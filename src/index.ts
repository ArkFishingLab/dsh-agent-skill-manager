/**
 * Agent & Skill Manager — host half.
 *
 * Registers Package-private RPC methods that the browser half calls through
 * `host.call(...)`. Each method reads the live `agentPresets` / `skills`
 * services and returns only the leaf scalar fields the UI needs — never the
 * live Service objects themselves.
 */

/** Services required at activation time. */
export const inject = ['agentPresets', 'skills', 'agents']

/**
 * Shape of one agent preset, projected to plain JSON for the UI. Mirrors the
 * real `AgentPreset` interface (packages/preset/agent-presets) but strips it to
 * scalar leaves safe to cross the Client→Host RPC boundary.
 */
export interface PresetSummary {
  id: string
  trust: string | null
  path: string
  name: string | null
  description: string | null
  order: number | null
  broken: string | null
}

/**
 * Shape of one skill, projected to plain JSON for the UI. Mirrors the real
 * `SkillSummary` interface (packages/skill/skill) stripped to scalar leaves.
 * `source` and `provider` are string literals in the real type.
 */
export interface SkillSummary {
  name: string
  description: string
  whenToUse: string | null
  modelInvocable: boolean | null
  userInvocable: boolean | null
  source: string | null
  provider: string | null
}

/**
 * Normalize a live `AgentPreset` record to plain JSON. `path` is required on
 * the real type; if it is somehow absent we drop the entry rather than emit a
 * half-shaped object.
 */
function summarizePreset(raw: unknown): PresetSummary | null {
  if (raw === null || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' ? r.id : ''
  const path = typeof r.path === 'string' ? r.path : ''
  if (!id || !path) return null
  return {
    id,
    path,
    trust: typeof r.trust === 'string' ? r.trust : null,
    name: typeof r.name === 'string' ? r.name : null,
    description: typeof r.description === 'string' ? r.description : null,
    order: typeof r.order === 'number' ? r.order : null,
    broken: typeof r.broken === 'string' ? r.broken : null,
  }
}

/** `source` is `SkillSource = string-literal-union | (string & {})`. */
function asString(v: unknown): string | null {
  return typeof v === 'string' ? v : null
}

function summarizeSkill(raw: unknown): SkillSummary | null {
  if (raw === null || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = typeof r.name === 'string' ? r.name : ''
  const description = typeof r.description === 'string' ? r.description : ''
  if (!name) return null
  const inv = r.invocation as Record<string, unknown> | undefined
  return {
    name,
    description,
    whenToUse: asString(r.whenToUse),
    modelInvocable: typeof inv?.modelInvocable === 'boolean' ? inv.modelInvocable : null,
    userInvocable: typeof inv?.userInvocable === 'boolean' ? inv.userInvocable : null,
    source: asString(r.source),
    provider: asString(r.provider),
  }
}

/**
 * Host plugin body. Registers Package-private handlers under `harness.handle`.
 * Each handler belongs to the current fiber and is removed on stop/update.
 */
export function apply(ctx: any): void {
  // --- Agent presets -------------------------------------------------------

  harness.handle('asm.presets.list', async () => {
    const presets = ctx.get('agentPresets') as
      | { list?: () => Promise<unknown[]> }
      | undefined
    if (presets === undefined || typeof presets.list !== 'function') {
      return { ok: false, error: 'agentPresets service unavailable', items: [] }
    }
    const raw = await presets.list()
    const items = (Array.isArray(raw) ? raw : [])
      .map(summarizePreset)
      .filter((x): x is PresetSummary => x !== null)
    return { ok: true, items }
  })

  harness.handle('asm.presets.copy', async (args: any) => {
    const from = args?.from
    const id = args?.id
    const name = args?.name
    if (typeof from !== 'string' || typeof id !== 'string') {
      return { ok: false, error: 'from and id are required' }
    }
    const presets = ctx.get('agentPresets') as
      | { copy?: (from: string, id: string, name?: string) => Promise<void> }
      | undefined
    if (presets === undefined || typeof presets.copy !== 'function') {
      return { ok: false, error: 'agentPresets service unavailable' }
    }
    await presets.copy(from, id, typeof name === 'string' ? name : undefined)
    return { ok: true }
  })

  harness.handle('asm.presets.remove', async (args: any) => {
    const id = args?.id
    if (typeof id !== 'string') return { ok: false, error: 'id is required' }
    const presets = ctx.get('agentPresets') as
      | { remove?: (id: string) => Promise<void> }
      | undefined
    if (presets === undefined || typeof presets.remove !== 'function') {
      return { ok: false, error: 'agentPresets service unavailable' }
    }
    await presets.remove(id)
    return { ok: true }
  })

  // --- Skills -------------------------------------------------------------

  harness.handle('asm.skills.list', async () => {
    const skills = ctx.get('skills') as
      | { list?: (options?: unknown) => Promise<unknown[]> }
      | undefined
    if (skills === undefined || typeof skills.list !== 'function') {
      return { ok: false, error: 'skills service unavailable', items: [] }
    }
    // Resolve the calling agent so skill lookup sees the session's layered
    // registry. Preset-injected skills (cordis's skill-filesystem row,
    // beisen-* session skills) live in the scope chain, not the global layer —
    // `{}` reads global alone and returns nothing.
    const agents = ctx.get('agents') as
      | { currentInitiator?: () => { session?: { header?: { cwd?: string } } } | undefined }
      | undefined
    const agent = agents?.currentInitiator?.()
    const cwd = agent?.session?.header?.cwd
    const raw = await skills.list({ cwd, scope: agent })
    const items = (Array.isArray(raw) ? raw : [])
      .map(summarizeSkill)
      .filter((x): x is SkillSummary => x !== null)
    return { ok: true, items }
  })

  harness.handle('asm.skills.get', async (args: any) => {
    const name = args?.name
    if (typeof name !== 'string') return { ok: false, error: 'name is required' }
    const skills = ctx.get('skills') as
      | { get?: (name: string, options?: unknown) => Promise<unknown> }
      | undefined
    if (skills === undefined || typeof skills.get !== 'function') {
      return { ok: false, error: 'skills service unavailable' }
    }
    const raw = await skills.get(name, {})
    const item = summarizeSkill(raw)
    return { ok: true, item }
  })
}