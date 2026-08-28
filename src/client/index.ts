/**
 * Agent & Skill Manager — browser half.
 *
 * Registers one Settings section ("Agent & Skill 管理") that lists agent
 * presets and skills through the Package-private Host RPC declared by the host
 * half. All data crossing the boundary is plain JSON.
 */

import type { ConnectionHandle } from '@deepseek-ai/dsh-client-connection/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import { resolveSlotLabel } from '@deepseek-ai/dsh-client-ui-slots'

// React is available at runtime via the client runtime; reference it without a
// value import so the bundle stays external-clean.
import React from 'react'

/** Services required at activation time on the client. */
export const inject = ['slots', 'locale', 'connection']

/** Dictionary namespace owned by this plugin. */
const NS = 'agent.skill.manager'

const en = {
  nav: 'Agent & Skill',
  title: 'Agent & Skill 管理',
  presets: 'Agent 预设',
  skills: 'Skills',
  refresh: 'Refresh',
  copy: 'Copy',
  remove: 'Remove',
  empty: 'No items',
  loading: 'Loading…',
  error: 'Failed to load',
  name: 'Name',
  id: 'Id',
  path: 'Path',
  description: 'Description',
  copyFrom: 'From id',
  newId: 'New id',
  copyName: 'New name (optional)',
  doCopy: 'Copy preset',
  doRemove: 'Remove',
  cancel: 'Cancel',
  provider: 'Provider',
  source: 'Source',
  trust: 'Trust',
  broken: 'Broken',
}

const zh: typeof en = {
  nav: 'Agent & Skill',
  title: 'Agent & Skill 管理',
  presets: 'Agent 预设',
  skills: 'Skills',
  refresh: '刷新',
  copy: '复制',
  remove: '删除',
  empty: '暂无条目',
  loading: '加载中…',
  error: '加载失败',
  name: '名称',
  id: 'ID',
  path: '路径',
  description: '说明',
  copyFrom: '来源 ID',
  newId: '新 ID',
  copyName: '新名称（可选）',
  doCopy: '复制预设',
  doRemove: '删除',
  cancel: '取消',
  provider: '提供者',
  source: '来源',
  trust: '信任',
  broken: '损坏',
}

interface PresetSummary {
  id: string
  trust: string | null
  path: string
  name: string | null
  description: string | null
  order: number | null
  broken: string | null
}
interface SkillSummary {
  name: string
  description: string
  whenToUse: string | null
  modelInvocable: boolean | null
  userInvocable: boolean | null
  source: string | null
  provider: string | null
}

/** Small inline styles so we ship zero CSS modules and stay dependency-free. */
const s = {
  wrap: { display: 'flex', flexDirection: 'column' as const, gap: 16, padding: 12 },
  section: { display: 'flex', flexDirection: 'column' as const, gap: 8 },
  row: { display: 'flex', gap: 8, alignItems: 'center' },
  table: { width: '100%', borderCollapse: 'collapse' as const, fontSize: 13 },
  th: { textAlign: 'left' as const, padding: '4px 8px', borderBottom: '1px solid var(--dsh-border)' },
  td: { padding: '4px 8px', borderBottom: '1px solid var(--dsh-border)' },
  btn: { padding: '4px 10px', cursor: 'pointer' },
  input: { padding: '4px 6px', flex: 1, minWidth: 0 },
  muted: { color: 'var(--dsh-muted, #888)', fontSize: 12 },
}

function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => void
} {
  const [data, setData] = React.useState<T | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [tick, setTick] = React.useState(0)
  React.useEffect(() => {
    let alive = true
    setLoading(true)
    fn()
      .then((v) => { if (alive) { setData(v); setError(null) } })
      .catch((e) => { if (alive) setError(String(e?.message ?? e)) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])
  return { data, error, loading, reload: () => setTick((t) => t + 1) }
}

function PresetsPanel({ host }: { host: ConnectionHandle }) {
  const t = useLocale()
  const { data, error, loading, reload } = useAsync(async () => {
    const r = await host.call('asm.presets.list', {}) as { ok: boolean; items?: PresetSummary[]; error?: string }
    if (!r.ok) throw new Error(r.error ?? 'error')
    return r.items ?? []
  }, [])
  const [copyFrom, setCopyFrom] = React.useState('')
  const [newId, setNewId] = React.useState('')
  const [newName, setNewName] = React.useState('')

  async function doCopy() {
    if (!copyFrom || !newId) return
    await host.call('asm.presets.copy', { from: copyFrom, id: newId, name: newName || undefined })
    setCopyFrom(''); setNewId(''); setNewName('')
    reload()
  }
  async function doRemove(id: string) {
    if (!confirm(`Remove preset ${id}?`)) return
    await host.call('asm.presets.remove', { id })
    reload()
  }

  return React.createElement('div', { style: s.section },
    React.createElement('div', { style: s.row },
      React.createElement('strong', null, t.presets),
      React.createElement('button', { style: s.btn, onClick: reload }, t.refresh),
    ),
    loading && React.createElement('div', { style: s.muted }, t.loading),
    error && React.createElement('div', { style: s.muted }, `${t.error}: ${error}`),
    !loading && !error && (data?.length
      ? React.createElement('table', { style: s.table },
          React.createElement('thead', null,
            React.createElement('tr', null,
              React.createElement('th', { style: s.th }, t.id),
              React.createElement('th', { style: s.th }, t.name),
              React.createElement('th', { style: s.th }, t.trust),
              React.createElement('th', { style: s.th }, t.path),
              React.createElement('th', { style: s.th }, '')),
          ),
          React.createElement('tbody', null,
            data.map((p) => React.createElement('tr', { key: p.id },
              React.createElement('td', { style: s.td }, p.id),
              React.createElement('td', { style: s.td }, p.name ?? ''),
              React.createElement('td', { style: s.td }, p.trust ?? ''),
              React.createElement('td', { style: s.td }, p.path ?? ''),
              React.createElement('td', { style: s.td },
                React.createElement('button', { style: s.btn, onClick: () => doRemove(p.id) }, t.remove),
              ),
            )),
          ),
        )
      : React.createElement('div', { style: s.muted }, t.empty)
    ),
    React.createElement('div', { style: s.row },
      React.createElement('input', { style: s.input, placeholder: t.copyFrom, value: copyFrom, onChange: (e: any) => setCopyFrom(e.target.value) }),
      React.createElement('input', { style: s.input, placeholder: t.newId, value: newId, onChange: (e: any) => setNewId(e.target.value) }),
      React.createElement('input', { style: s.input, placeholder: t.copyName, value: newName, onChange: (e: any) => setNewName(e.target.value) }),
      React.createElement('button', { style: s.btn, onClick: doCopy }, t.doCopy),
    ),
  )
}

function SkillsPanel({ host }: { host: ConnectionHandle }) {
  const t = useLocale()
  const { data, error, loading, reload } = useAsync(async () => {
    const r = await host.call('asm.skills.list', {}) as { ok: boolean; items?: SkillSummary[]; error?: string }
    if (!r.ok) throw new Error(r.error ?? 'error')
    return r.items ?? []
  }, [])

  return React.createElement('div', { style: s.section },
    React.createElement('div', { style: s.row },
      React.createElement('strong', null, t.skills),
      React.createElement('button', { style: s.btn, onClick: reload }, t.refresh),
    ),
    loading && React.createElement('div', { style: s.muted }, t.loading),
    error && React.createElement('div', { style: s.muted }, `${t.error}: ${error}`),
    !loading && !error && (data?.length
      ? React.createElement('table', { style: s.table },
          React.createElement('thead', null,
            React.createElement('tr', null,
              React.createElement('th', { style: s.th }, t.name),
              React.createElement('th', { style: s.th }, t.description),
              React.createElement('th', { style: s.th }, t.provider),
              React.createElement('th', { style: s.th }, t.source)),
          ),
          React.createElement('tbody', null,
            data.map((k) => React.createElement('tr', { key: k.name },
              React.createElement('td', { style: s.td }, k.name),
              React.createElement('td', { style: s.td }, k.description ?? ''),
              React.createElement('td', { style: s.td }, k.provider ?? ''),
              React.createElement('td', { style: s.td }, k.source ?? ''),
            )),
          ),
        )
      : React.createElement('div', { style: s.muted }, t.empty)
    ),
  )
}

// Locale hook: reads the plugin's own dictionary registered via ctx.locale.
function useLocale() {
  // Minimal: returns `en` merged with `zh` based on runtime locale snapshot.
  // A real build wires ctx.locale.bind(NS); here we keep it self-contained.
  return { ...en, ...zh }
}

/**
 * Settings section component. Props are provided by the settings shell Slot.
 */
export function AgentSkillSection(_props: unknown) {
  // Obtain the connection handle through the Slot's inject contract at the
  // panel level. The settings shell passes a standard props object; we read
  // the connection from a module-level closure set in apply().
  const host = sectionHost!
  return React.createElement('div', { style: s.wrap },
    React.createElement('h2', null, en.title),
    React.createElement(PresetsPanel, { host }),
    React.createElement(SkillsPanel, { host }),
  )
}

// Module-level handle populated by apply() so the section component can reach
// the connection without prop-drilling through the settings shell.
let sectionHost: ConnectionHandle | null = null

/**
 * Browser plugin body. Registers the locale dictionary and the settings
 * section that hosts the two panels.
 */
export function apply(ctx: ClientContext): void {
  const conn = ctx.get('connection') as ConnectionHandle | undefined
  if (conn === undefined) return
  sectionHost = conn

  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'agent-skill-manager: dictionaries')

  const t = ctx.locale.bind(NS)

  ctx.slots.inject('settings.section', () => ctx.slots.register(
    {
      name: 'settings.section',
      id: 'agent-skill-manager',
      order: 16,
      label: () => t('nav'),
      locale: NS,
    },
    AgentSkillSection,
  ))
}

export { resolveSlotLabel }
