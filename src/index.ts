/**
 * Agent & Skill Manager — host half.
 *
 * Registers Package-private RPC methods that the browser half calls through
 * `host.call(...)`. Each method reads the live `agentPresets` / `skills`
 * services and returns only the leaf scalar fields the UI needs — never the
 * live Service objects themselves.
 */

/** Services required at activation time. */
export const inject = ['agentPresets', 'skills']

/** Shape of one agent preset, projected to plain JSON for the UI. */
export interface PresetSummary {
  id: string
  name?: string
  path?: string
  description?: string
}

/** Shape of one skill, projected to plain JSON for the UI. */
export interface SkillSummary {
  name: string
  description?: string
  source?: string
}

/**
 * Normalize a live preset record to plain JSON. Keeps only scalar leaves so the
 * value stays safe to cross the Client→Host RPC boundary.
 */
function summarizePreset(raw: unknown): PresetSummary | null {
  if (raw === null || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const id = typeof r.id === 'string' ? r.id : typeof r.name === 'string' ? r.name : ''
  if (!id) return null
  return {
    id,
    name: typeof r.name === 'string' ? r.name : undefined,
    path: typeof r.path === 'string' ? r.path : undefined,
    description: typeof r.description === 'string' ? r.description : undefined,
  }
}

function summarizeSkill(raw: unknown): SkillSummary | null {
  if (raw === null || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const name = typeof r.name === 'string' ? r.name : ''
  if (!name) return null
  return {
    name,
    description: typeof r.description === 'string' ? r.description : undefined,
    source: typeof r.source === 'string' ? r.source : undefined,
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
    const raw = await skills.list({})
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