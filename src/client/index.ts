/**
 * Agent & Skill Manager — browser half.
 *
 * Registers one Settings section ("Agent & Skill 管理") that lists agent
 * presets and skills through the Package-private Host RPC declared by the host
 * half. All data crossing the boundary is plain JSON.
 *
 * UI: one card per preset / skill — name line (with trust/source badge and a
 * chevron), ellipsized description line (full text on hover via title), and a
 * click-to-expand detail section showing the path / provider / source.
 * Styling uses the official DSH theme tokens (--dsw-alias-*) so the panel
 * follows light/dark mode automatically.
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
  refresh: '刷新',
  remove: '删除',
  copy: '复制',
  empty: '暂无条目',
  loading: '加载中…',
  error: '加载失败',
  name: '名称',
  id: 'ID',
  path: '路径',
  trust: '信任',
  provider: '提供者',
  source: '来源',
  copyFrom: '来源 ID',
  newId: '新 ID',
  copyName: '新名称（可选）',
  doCopy: '复制预设',
  doRemove: '删除',
  broken: '异常',
  system: '系统',
  user: '用户',
  clickHint: '点击展开详情',
  subtitle: '点击卡片展开详情',
  appliesTo: '适用',
}

const zh: typeof en = en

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

/** DSH official theme tokens (light/dark aware). */
const C = {
  bg: 'var(--dsw-alias-bg-layer-1)',
  bg2: 'var(--dsw-alias-bg-layer-2)',
  border: 'var(--dsw-alias-border-l1)',
  border2: 'var(--dsw-alias-border-l2)',
  brand: 'var(--dsw-alias-brand-primary)',
  label: 'var(--dsw-alias-label-primary)',
  label2: 'var(--dsw-alias-label-secondary)',
  error: 'var(--dsw-alias-state-error-primary)',
  warn: 'var(--dsw-alias-state-warn-primary)',
}

const card = { background: C.bg, border: '1px solid ' + C.border, borderRadius: 10, padding: '14px 16px', marginBottom: 12 }
const cardHead = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }
const title = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600, color: C.label }
const dot = { width: 8, height: 8, borderRadius: '50%', background: C.brand, display: 'inline-block' }
const btn = { padding: '4px 12px', borderRadius: 6, border: '1px solid ' + C.border2, background: C.bg2, color: C.label, cursor: 'pointer', fontSize: 12 }
const btnPrimary = { padding: '5px 14px', borderRadius: 6, border: 'none', background: C.brand, color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500 }
const btnDanger = { padding: '3px 10px', borderRadius: 6, border: '1px solid ' + C.error, background: 'transparent', color: C.error, cursor: 'pointer', fontSize: 12 }
const muted = { color: C.label2, fontSize: 13 }
const emptyBox = { padding: '18px', textAlign: 'center', color: C.label2, fontSize: 13, border: '1px dashed ' + C.border2, borderRadius: 8 }
const input = { padding: '5px 8px', borderRadius: 6, border: '1px solid ' + C.border2, background: C.bg2, color: C.label, fontSize: 12, flex: 1, minWidth: 0 }
const rowGap = { display: 'flex', gap: 8, alignItems: 'center' }
const badge = { display: 'inline-block', padding: '1px 7px', borderRadius: 999, fontSize: 11, fontWeight: 500, marginLeft: 6 }
const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 12 }

// item card
const itemCard = {
  background: C.bg2,
  border: '1px solid ' + C.border,
  borderRadius: 8,
  padding: '9px 12px',
  marginBottom: 7,
  cursor: 'pointer',
  transition: 'border-color .15s',
}
const itemTop = { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }
const itemName = { fontWeight: 600, fontSize: 13, color: C.label, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }
const itemDesc = { fontSize: 12, color: C.label2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 3 }
const itemDetail = { marginTop: 7, paddingTop: 7, borderTop: '1px dashed ' + C.border2, fontSize: 12, color: C.label2, display: 'flex', flexDirection: 'column', gap: 4 }
const detailRow = { display: 'flex', gap: 6, alignItems: 'flex-start' }
const detailLabel = { color: C.label2, minWidth: 46, flexShrink: 0 }
const detailValue = { color: C.label, wordBreak: 'break-all', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: 11.5 }
const chevron = { color: C.label2, fontSize: 12, flexShrink: 0, transition: 'transform .15s', marginLeft: 'auto' }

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
  const key = JSON.stringify(deps || [])
  React.useEffect(() => {
    let alive = true
    setLoading(true)
    fn()
      .then((v) => { if (alive) { setData(v); setError(null) } })
      .catch((e) => { if (alive) setError(String((e && (e as Error).message) || e)) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, tick])
  return { data, error, loading, reload: () => setTick((t) => t + 1) }
}

function trustBadge(trust: string | null): React.ReactElement | null {
  if (trust === 'system') {
    return React.createElement('span', { style: Object.assign({}, badge, { background: C.bg, color: C.label2, border: '1px solid ' + C.border2 }) }, en.system)
  }
  if (trust === 'user') {
    return React.createElement('span', { style: Object.assign({}, badge, { background: C.brand + '22', color: C.brand }) }, en.user)
  }
  return null
}

function PresetCard(props: { preset: PresetSummary }): React.ReactElement {
  const p = props.preset
  const [open, setOpen] = React.useState(false)
  const top = React.createElement('div', { style: itemTop },
    React.createElement('span', { style: itemName }, p.id),
    trustBadge(p.trust),
    React.createElement('span', { style: chevron }, open ? '▾' : '▸'))
  const desc = React.createElement('div', { style: itemDesc, title: p.description || '' }, p.description || '')
  let detail: React.ReactElement | null = null
  if (open) {
    const rows: React.ReactElement[] = []
    if (p.path) rows.push(React.createElement('div', { key: 'path', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.path),
      React.createElement('span', { style: detailValue }, p.path)))
    if (p.description) rows.push(React.createElement('div', { key: 'desc', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.name),
      React.createElement('span', { style: Object.assign({}, detailValue, { fontFamily: 'inherit', fontSize: 12 }) }, p.description)))
    if (p.broken) rows.push(React.createElement('div', { key: 'broken', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.broken),
      React.createElement('span', { style: Object.assign({}, detailValue, { color: C.error }) }, p.broken)))
    detail = React.createElement('div', { style: itemDetail }, rows)
  }
  return React.createElement('div', { style: itemCard, onClick: () => setOpen(!open), title: en.clickHint }, top, desc, detail)
}

function SkillCard(props: { skill: SkillSummary }): React.ReactElement {
  const k = props.skill
  const [open, setOpen] = React.useState(false)
  const srcBadge = React.createElement('span', { style: Object.assign({}, badge, { background: C.bg, color: C.label2, border: '1px solid ' + C.border2 }) }, k.source || '')
  const top = React.createElement('div', { style: itemTop },
    React.createElement('span', { style: itemName }, k.name),
    srcBadge,
    React.createElement('span', { style: chevron }, open ? '▾' : '▸'))
  const desc = React.createElement('div', { style: itemDesc, title: k.description || '' }, k.description || '')
  let detail: React.ReactElement | null = null
  if (open) {
    const rows: React.ReactElement[] = []
    if (k.provider) rows.push(React.createElement('div', { key: 'provider', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.provider),
      React.createElement('span', { style: detailValue }, k.provider)))
    if (k.source) rows.push(React.createElement('div', { key: 'source', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.source),
      React.createElement('span', { style: detailValue }, k.source)))
    if (k.whenToUse) rows.push(React.createElement('div', { key: 'when', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.appliesTo),
      React.createElement('span', { style: Object.assign({}, detailValue, { fontFamily: 'inherit', fontSize: 12 }) }, k.whenToUse)))
    if (k.description) rows.push(React.createElement('div', { key: 'desc', style: detailRow },
      React.createElement('span', { style: detailLabel }, en.name),
      React.createElement('span', { style: Object.assign({}, detailValue, { fontFamily: 'inherit', fontSize: 12 }) }, k.description)))
    detail = React.createElement('div', { style: itemDetail }, rows)
  }
  return React.createElement('div', { style: itemCard, onClick: () => setOpen(!open), title: en.clickHint }, top, desc, detail)
}

function PresetsPanel(): React.ReactElement {
  const state = useAsync(async () => {
    const r = await host.call('asm.presets.list', {}) as { ok: boolean; items?: PresetSummary[]; error?: string }
    if (!r || !r.ok) throw new Error((r && r.error) || 'error')
    return r.items || []
  }, [])
  const data = state.data || []
  const [copyFrom, setCopyFrom] = React.useState('')
  const [newId, setNewId] = React.useState('')
  const [newName, setNewName] = React.useState('')
  async function doCopy(): Promise<void> {
    if (!copyFrom || !newId) return
    await host.call('asm.presets.copy', { from: copyFrom, id: newId, name: newName || undefined })
    setCopyFrom(''); setNewId(''); setNewName('')
    state.reload()
  }
  async function doRemove(id: string): Promise<void> {
    if (!window.confirm('Remove preset ' + id + '?')) return
    await host.call('asm.presets.remove', { id })
    state.reload()
  }

  const header = React.createElement('div', { style: cardHead },
    React.createElement('div', { style: title },
      React.createElement('span', { style: dot }),
      React.createElement('span', null, en.presets),
      React.createElement('span', { style: muted }, '(' + data.length + ')')),
    React.createElement('button', { style: btn, onClick: state.reload }, '↻ ' + en.refresh))

  let body: React.ReactElement | React.ReactElement[]
  if (state.loading) {
    body = React.createElement('div', { style: muted }, en.loading)
  } else if (state.error) {
    body = React.createElement('div', { style: Object.assign({}, muted, { color: C.error }) }, en.error + ': ' + state.error)
  } else if (!data.length) {
    body = React.createElement('div', { style: emptyBox }, en.empty)
  } else {
    body = data.map((p) => React.createElement(PresetCard, { key: p.id, preset: p }))
  }

  const copyRow = React.createElement('div', { style: Object.assign({}, rowGap, { marginTop: 10 }) },
    React.createElement('input', { style: input, placeholder: en.copyFrom, value: copyFrom, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setCopyFrom(e.target.value) }),
    React.createElement('input', { style: input, placeholder: en.newId, value: newId, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setNewId(e.target.value) }),
    React.createElement('input', { style: input, placeholder: en.copyName, value: newName, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setNewName(e.target.value) }),
    React.createElement('button', { style: btnPrimary, onClick: doCopy }, en.doCopy))

  return React.createElement('div', { style: card }, header, body, copyRow)
}

function SkillsPanel(props: { sessionId: string | undefined }): React.ReactElement {
  const sessionId = props.sessionId
  const state = useAsync(async () => {
    if (!sessionId) return [] as SkillSummary[]
    const r = await host.call('asm.skills.list', { sessionId }) as { ok: boolean; items?: SkillSummary[]; error?: string }
    if (!r || !r.ok) throw new Error((r && r.error) || 'error')
    return r.items || []
  }, [sessionId])
  const data = state.data || []

  const header = React.createElement('div', { style: cardHead },
    React.createElement('div', { style: title },
      React.createElement('span', { style: dot }),
      React.createElement('span', null, en.skills),
      React.createElement('span', { style: muted }, '(' + data.length + ')')),
    React.createElement('button', { style: btn, onClick: state.reload }, '↻ ' + en.refresh))

  let body: React.ReactElement | React.ReactElement[]
  if (state.loading) {
    body = React.createElement('div', { style: muted }, en.loading)
  } else if (state.error) {
    body = React.createElement('div', { style: Object.assign({}, muted, { color: C.error }) }, en.error + ': ' + state.error)
  } else if (!data.length) {
    body = React.createElement('div', { style: emptyBox }, en.empty)
  } else {
    body = data.map((k) => React.createElement(SkillCard, { key: k.name, skill: k }))
  }

  return React.createElement('div', { style: card }, header, body)
}

/**
 * Settings section component. Props are provided by the settings shell Slot.
 */
export function AgentSkillSection(props: unknown): React.ReactElement {
  // useSessions is a selector hook: useSessions(s => s.current)
  let current: string | undefined
  try {
    const p = props as { useSessions?: (sel: (st: { current?: string }) => unknown) => unknown }
    current = typeof p.useSessions === 'function'
      ? p.useSessions((st) => (st && st.current) || undefined) as string | undefined
      : undefined
  } catch {
    current = undefined
  }
  return React.createElement('div', { style: { padding: 4, maxWidth: 880 } },
    React.createElement('h2', { style: { fontSize: 18, fontWeight: 600, margin: '0 0 4px', color: C.label } }, en.title),
    React.createElement('div', { style: Object.assign({}, muted, { marginBottom: 14 }) }, en.subtitle),
    React.createElement(PresetsPanel, null),
    React.createElement(SkillsPanel, { sessionId: current }))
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
