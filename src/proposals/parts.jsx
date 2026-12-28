import { createContext, useContext, useEffect, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { STAGE_CODES } from './copy.js'
import { ROLES, cutAllowed, currentStage, daysUntil, freeQty, kickoffChecksDone, projectProgress, stageFraction, useHub, useHubStore } from './hubStore.jsx'

// Inside a view-only stage or tile every input renders as plain text.
export const ReadOnlyCtx = createContext(false)

// ---------- formatting ----------
export const localeTag = (locale) => (locale === 'pl' ? 'pl-PL' : 'en-GB')
export const fmtDate = (isoDate, locale) =>
  isoDate ? new Date(isoDate + 'T00:00:00').toLocaleDateString(localeTag(locale), { day: 'numeric', month: 'short', year: 'numeric' }) : '-'
export const fmtMoney = (v, locale) =>
  new Intl.NumberFormat(localeTag(locale), { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Number(v) || 0)
export const stageName = (c, code) => c.stageNames[STAGE_CODES.indexOf(code)]
export const timeAgo = (ts, locale) => {
  const m = Math.round((Date.now() - ts) / 60000)
  const rtf = new Intl.RelativeTimeFormat(localeTag(locale), { numeric: 'auto' })
  if (m < 1) return rtf.format(0, 'minute')
  if (m < 60) return rtf.format(-m, 'minute')
  if (m < 60 * 24) return rtf.format(-Math.round(m / 60), 'hour')
  return rtf.format(-Math.round(m / 1440), 'day')
}

const DATE_FIELDS = ['cnc_start', 'ready_at_plant', 'container_pickup', 'eta']
const fmtField = (key, v, locale) => (DATE_FIELDS.includes(key) ? fmtDate(v, locale) : key === 'value' ? fmtMoney(v, locale) : key === 'queue' ? `#${v}` : String(v))

export const tileLabel = (tile, c) => tile.label || (tile.labelKey && c.tileLabels[tile.labelKey]) || c.fields[tile.field] || '-'
export const tileRead = (tile, p) => (tile.field === 'qa' ? p.qa.done : tile.field ? p[tile.field] : tile.value)
export const tileTotalRead = (tile, p) => (tile.field === 'qa' ? p.qa.total : tile.total)
export function fmtTileValue(type, v, locale, unit, total) {
  if (type === 'date') return fmtDate(v, locale)
  if (type === 'money') return fmtMoney(v, locale)
  if (type === 'progress') return total === undefined ? String(v ?? 0) : `${v ?? 0} / ${total ?? 0}`
  if (v === '' || v === null || v === undefined) return '-'
  return unit ? `${v} ${unit}` : String(v)
}

export function describeEvent(ev, c, locale) {
  switch (ev.kind) {
    case 'field': return `${c.fields[ev.key]}: ${fmtField(ev.key, ev.from, locale)} → ${fmtField(ev.key, ev.to, locale)}`
    case 'stage': return c.events.stage(ev.code, stageName(c, ev.code), c.status[ev.from], c.status[ev.to])
    case 'gate': return ev.key === 'sd_released' ? c.gate.sd : c.events[ev.key]
    case 'check': return c.events.kickoff_check(c.kickoff.checks[ev.key], ev.on)
    case 'fab': return c.events.fab(c.fab[ev.key], ev.on)
    case 'qa': return c.events.qa(ev.n)
    case 'container': return c.events.container(`${ev.no}: ${c.containers.status[ev.to]}`)
    case 'containerAdded': return c.events.containerAdded
    case 'note': return c.events.note(ev.noteKind === 'client' ? c.client_visible : c.internal)
    case 'tile': return `${tileLabel(ev.tile, c)}: ${fmtTileValue(ev.tileType, ev.from, locale)} → ${fmtTileValue(ev.tileType, ev.to, locale)}`
    case 'tileTotal': return c.events.tileTotal(tileLabel(ev.tile, c), ev.from, ev.to)
    case 'tileAdded': return c.events.tileAdded(tileLabel(ev.tile, c))
    case 'tileRemoved': return c.events.tileRemoved(tileLabel(ev.tile, c))
    case 'tileRenamed': return c.events.tileRenamed(tileLabel(ev.tile, c), ev.to)
    case 'tileAccess': return c.events.tileAccess(tileLabel(ev.tile, c), c.roles[ev.role], c.access[ev.level])
    default: return ''
  }
}

// ---------- small atoms ----------
const IMPACT_STYLE = {
  sales: 'bg-amber-50 text-amber-700',
  production: 'bg-navy-soft text-navy',
  both: 'bg-accent-soft text-accent-600',
  neutral: 'bg-[#eef1f5] text-muted',
}
export function ImpactPill({ impact }) {
  const { c } = useHub()
  return <span className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] ${IMPACT_STYLE[impact]}`}>{c.impact[impact]}</span>
}

export function Tag({ children, tone = 'muted' }) {
  const tones = { muted: 'bg-[#eef1f5] text-muted', warn: 'bg-amber-50 text-amber-700', ok: 'bg-ok-soft text-ok', accent: 'bg-accent-soft text-accent-600' }
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.08em] ${tones[tone]}`}>{children}</span>
}

export function Panel({ eyebrow, title, right, children, className = '' }) {
  return (
    <section className={`panel p-5 ${className}`}>
      {(eyebrow || title || right) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            {title && <h2 className="mt-1 text-[16px] font-extrabold tracking-[-0.03em] text-navy">{title}</h2>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  )
}

// ---------- click-to-edit ----------
export function Editable({ value, onSave, type = 'text', display, placeholder = '-', big = false, wrap = false, disabled: disabledProp = false, className = '' }) {
  const readOnly = useContext(ReadOnlyCtx)
  const disabled = disabledProp || readOnly
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])

  function commit() {
    setEditing(false)
    const next = type === 'number' ? Number(draft) : draft
    if (type === 'number' && Number.isNaN(next)) return setDraft(value)
    if (next !== value && next !== '') onSave(next)
    else setDraft(value)
  }

  if (disabled) return <span className={`inline-block max-w-full ${wrap ? 'break-words' : ''} py-1 ${big ? 'text-[22px] font-extrabold tracking-[-0.03em]' : 'text-[13px] font-bold'} text-navy ${className}`}>{display ?? (value || placeholder)}</span>

  if (editing) {
    return (
      <input
        autoFocus
        type={type}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') { setDraft(value); setEditing(false) }
        }}
        className={`w-full rounded-lg border border-navy-2 bg-white px-2.5 font-bold text-navy focus:outline-none focus:ring-2 focus:ring-navy/10 ${big ? 'h-11 text-[20px]' : 'h-9 text-[13px]'}`}
      />
    )
  }
  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title="Click to edit"
      className={`group -mx-2 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 text-left text-navy transition-colors hover:bg-navy-soft ${big ? 'text-[22px] font-extrabold tracking-[-0.03em]' : 'text-[13px] font-bold'} ${className}`}
    >
      <span className={wrap ? 'min-w-0 break-words' : 'truncate'}>{display ?? (value || placeholder)}</span>
      <Icon name="pencil" className="h-3.5 w-3.5 flex-none text-muted-2 opacity-0 transition-opacity group-hover:opacity-100" />
    </button>
  )
}

export function NoteBox({ label, tag, tagTone, value, onSave, placeholder, rows = 4 }) {
  const readOnly = useContext(ReadOnlyCtx)
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-muted">{label}</span>
        <Tag tone={tagTone}>{tag}</Tag>
      </div>
      <textarea
        rows={rows}
        value={draft}
        placeholder={readOnly ? '-' : placeholder}
        readOnly={readOnly}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => !readOnly && draft !== value && onSave(draft)}
        className={`w-full resize-y rounded-[10px] border border-line px-3 py-2 text-[13px] leading-relaxed focus:border-navy-2 focus:outline-none focus:ring-2 focus:ring-navy/10 ${readOnly ? 'bg-surface-soft text-muted' : 'bg-white'}`}
      />
    </div>
  )
}

export function StatusSwitch({ value, onChange, size = 'md', disabled = false }) {
  const { c } = useHub()
  const tone = { pending: 'text-muted', in_progress: 'text-accent-600', done: 'text-ok' }
  return (
    <div className="inline-grid grid-flow-col gap-0.5 rounded-[10px] border border-line bg-[#d3dce7] p-0.5" role="group">
      {['pending', 'in_progress', 'done'].map((s) => (
        <button
          key={s}
          type="button"
          disabled={disabled}
          onClick={() => onChange(s)}
          className={`rounded-lg font-bold transition-colors disabled:cursor-default ${size === 'sm' ? 'h-7 px-2.5 text-[11px]' : 'h-8 px-3 text-[12px]'} ${
            value === s ? `bg-white shadow-[0_2px_9px_rgba(26,45,66,0.08)] ${tone[s]}` : disabled ? 'text-muted/60' : 'text-muted hover:text-navy'
          }`}
        >
          {c.status[s]}
        </button>
      ))}
    </div>
  )
}

export function Checkbox({ checked, onChange, label, disabled: disabledProp }) {
  const disabled = useContext(ReadOnlyCtx) || disabledProp
  return (
    <label className={`flex items-center gap-3 rounded-[10px] border border-line px-3 py-2.5 text-[13px] font-semibold ${disabled ? 'bg-surface-soft text-muted' : 'cursor-pointer bg-white text-navy hover:border-navy/30'}`}>
      <span className={`grid h-5 w-5 flex-none place-items-center rounded-md border ${checked ? 'border-ok bg-ok text-white' : 'border-line bg-white'}`}>
        {checked && <Icon name="check" className="h-3.5 w-3.5" stroke={2.6} />}
      </span>
      <input type="checkbox" className="sr-only" checked={checked} disabled={disabled} onChange={onChange} />
      {label}
    </label>
  )
}

// ---------- stage stepper ----------
export function StageStepper({ selected, onSelect }) {
  const { project, c } = useHub()
  return (
    <ol className="flex gap-1 overflow-x-auto pb-1">
      {STAGE_CODES.map((code, i) => {
        const st = project.stages[code].status
        const sel = selected === code
        return (
          <li key={code} className="min-w-[112px] flex-1">
            <button
              type="button"
              onClick={() => onSelect?.(code)}
              className={`group w-full rounded-xl border px-3 py-2.5 text-left transition-colors ${sel ? 'border-navy bg-white shadow-panel' : 'border-transparent hover:bg-white/70'}`}
            >
              <span className="flex items-center gap-2">
                <span className={`grid h-6 w-6 flex-none place-items-center rounded-full border-2 text-[10px] font-extrabold ${
                  st === 'done' ? 'border-navy bg-navy text-white' : st === 'in_progress' ? 'border-accent-500 bg-white text-accent-600 ring-4 ring-accent-500/15' : 'border-line bg-white text-muted-2'
                }`}>
                  {st === 'done' ? <Icon name="check" className="h-3 w-3" stroke={3} /> : code}
                </span>
                {i < STAGE_CODES.length - 1 && <span className={`hidden h-0.5 flex-1 rounded sm:block ${st === 'done' ? 'bg-navy' : 'bg-line'}`} />}
              </span>
              <span className={`mt-2 block text-[11px] font-bold leading-tight ${sel ? 'text-navy' : 'text-muted'}`}>{stageName(c, code)}</span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

// ---------- gate banner ----------
export function GateBanner({ withActions = true }) {
  const { project, c, approveSD, exceptionSD, role, stageLevel } = useHub()
  const allowed = cutAllowed(project)
  // Client approval belongs to stage 03; the exception is the owner's call.
  const canApprove = !!project.sd.releasedBy && (!stageLevel || stageLevel('03') === 'edit')
  const canException = !role || role === 'owner'
  if (allowed) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-ok/25 bg-ok-soft px-4 py-3">
        <Icon name="check" className="mt-0.5 h-4 w-4 flex-none text-ok" stroke={2.4} />
        <div>
          <p className="text-[13px] font-extrabold text-ok">{c.gate.okTitle}</p>
          <p className="mt-0.5 text-[12px] text-navy-700">{c.gate.ok}</p>
        </div>
      </div>
    )
  }
  return (
    <div className="rounded-xl border border-amber-300/70 bg-amber-50 px-4 py-3">
      <div className="flex items-start gap-3">
        <Icon name="lock" className="mt-0.5 h-4 w-4 flex-none text-amber-700" />
        <div className="min-w-0">
          <p className="text-[13px] font-extrabold text-amber-800">{c.gate.blockedTitle}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-amber-900/80">{c.gate.blocked}</p>
          <p className="mt-1.5 text-[11px] text-amber-900/70">
            {c.gate.releasedBy}: <strong>{project.sd.releasedBy}</strong> · {c.gate.approvedBy}: <strong>{project.sd.approvedBy || c.gate.waitingClient}</strong>
          </p>
        </div>
      </div>
      {withActions && (canApprove || canException) && (
        <div className="mt-3 flex flex-wrap gap-2 pl-7">
          {canApprove && <button type="button" onClick={approveSD} className="btn-primary !px-3.5 !py-2 !shadow-none">{c.gate.approve}</button>}
          {canException && <button type="button" onClick={exceptionSD} className="btn-outline-dark !px-3.5 !py-2">{c.gate.exception}</button>}
        </div>
      )}
    </div>
  )
}

// ---------- attention + change log ----------
export function useAttention() {
  const { project, projectId, events, c, locale, inventory = [] } = useHub()
  const items = []
  // Stock allocated to this project that the plant does not have yet.
  if (STAGE_CODES.slice(0, 4).some((code) => project.stages[code].status !== 'done')) {
    inventory.filter((it) => it.alloc[projectId] && freeQty(it) < 0).forEach((it) =>
      items.push({ key: 'inv' + it.id, tone: 'warn', text: c.storage.shortAttention(it.name, -freeQty(it), it.unit), tag: c.storage.storageTag }))
  }
  if (project.kickoff.locked && project.sd.releasedBy && !project.sd.approvedBy && !project.sd.exception) {
    items.push({ key: 'sd', tone: 'warn', text: c.nextLines.approve, tag: stageName(c, '03') })
  }
  project.threads.filter((t) => t.waitingDays > 0).forEach((t) => items.push({ key: 'th' + t.id, tone: 'warn', text: `${t.subject} - ${c.waiting(t.waitingDays)}`, tag: c.messages }))
  events.filter((e) => e.attention && !e.ack).forEach((e) => items.push({ key: 'ev' + e.id, tone: 'accent', text: describeEvent(e, c, locale), tag: c.impact[e.impact], eventId: e.id }))
  return items
}

export function AttentionList() {
  const { c, ack } = useHub()
  const items = useAttention()
  return (
    <Panel eyebrow={c.attention} title={items.length ? `${items.length}` : undefined} className="!p-4">
      {items.length === 0 ? (
        <p className="text-[12px] text-muted">{c.attentionEmpty}</p>
      ) : (
        <ul className="grid gap-2">
          {items.map((it) => (
            <li key={it.key} className={`rounded-xl border px-3 py-2.5 ${it.tone === 'warn' ? 'border-amber-300/60 bg-amber-50' : 'border-accent-500/25 bg-accent-soft'}`}>
              <div className="flex items-start gap-2.5">
                <Icon name="flag" className={`mt-0.5 h-3.5 w-3.5 flex-none ${it.tone === 'warn' ? 'text-amber-700' : 'text-accent-600'}`} />
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-semibold leading-snug text-navy-900">{it.text}</p>
                  <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.1em] text-muted-2">{it.tag}</p>
                </div>
                {it.eventId && (
                  <button type="button" onClick={() => ack(it.eventId)} className="flex-none text-[11px] font-extrabold text-navy hover:text-accent-600">{c.ack}</button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}

export function EventFeed({ limit = 8 }) {
  const { events, c, locale, role } = useHub()
  if (role !== 'owner') return null
  return (
    <Panel eyebrow={c.log} right={<Tag tone="warn"><Icon name="lock" className="h-2.5 w-2.5" />{c.logOwnerOnly}</Tag>} className="!p-4">
      <p className="-mt-2 mb-3 text-[11px] text-muted-2">{c.logHint}</p>
      <ol className="relative grid gap-3">
        {events.slice(0, limit).map((e) => (
          <li key={e.id} className="relative flex gap-3">
            <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${e.impact === 'both' ? 'bg-accent-500' : e.impact === 'sales' ? 'bg-amber-500' : e.impact === 'production' ? 'bg-navy' : 'bg-muted-2'}`} />
            <div className="min-w-0 flex-1">
              <p className="text-[12px] font-semibold leading-snug text-navy-900">{describeEvent(e, c, locale)}</p>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-muted-2">
                <span>{e.author} · {timeAgo(e.ts, locale)}</span>
                <ImpactPill impact={e.impact} />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

export function SavedIndicator() {
  const { savedAt, c, locale } = useHub()
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted">
      <Icon name="check" className={`h-3.5 w-3.5 ${savedAt ? 'text-ok' : 'text-muted-2'}`} stroke={2.4} />
      {savedAt ? `${c.saved} · ${new Date(savedAt).toLocaleTimeString(localeTag(locale), { hour: '2-digit', minute: '2-digit' })}` : c.autosave}
    </span>
  )
}

export function DateCard({ field, label }) {
  const { project, setField, c, locale } = useHub()
  const v = project[field]
  const n = daysUntil(v)
  return (
    <div className="rounded-xl border border-line bg-surface-soft p-3.5">
      <p className="eyebrow">{label}</p>
      <div className="mt-1.5">
        <Editable type="date" value={v} display={fmtDate(v, locale)} onSave={(x) => setField(field, x)} />
      </div>
      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-2"><Icon name="clock" className="h-3 w-3" />{c.inDays(n)}</p>
    </div>
  )
}

export { cutAllowed, currentStage, daysUntil, kickoffChecksDone }

// ---------- roles ----------
export function RoleSwitch({ className = '' }) {
  const { c, role, setRole } = useHubStore()
  return (
    <div className={`flex min-w-0 flex-wrap items-center gap-2 ${className}`}>
      <span className="eyebrow">{c.viewAs}</span>
      <div className="max-w-full overflow-x-auto">
        <div className="inline-grid grid-flow-col gap-0.5 rounded-[10px] border border-line bg-[#d3dce7] p-0.5" role="group" aria-label={c.viewAs}>
          {ROLES.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={role === r}
              onClick={() => setRole(r)}
              className={`h-8 whitespace-nowrap rounded-lg px-3 text-[12px] font-bold transition-colors ${role === r ? 'bg-white text-navy shadow-[0_2px_9px_rgba(26,45,66,0.08)]' : 'text-muted hover:text-navy'}`}
            >
              {c.roles[r]}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ---------- roadmap bar (stage progress at a glance) ----------
export function RoadmapBar({ project, c }) {
  const done = STAGE_CODES.filter((code) => project.stages[code].status === 'done').length
  const pct = Math.round(projectProgress(project) * 100)
  const cur = currentStage(project)
  const finished = done === STAGE_CODES.length
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-[13px] font-extrabold text-navy">
          {finished ? c.board.complete : `${cur} · ${stageName(c, cur)}`}
        </p>
        <span className="flex-none text-[18px] font-extrabold leading-none tracking-[-0.03em] text-navy">{pct}%</span>
      </div>
      <ol className="mt-2.5 grid grid-cols-7 gap-1" aria-label={c.board.roadmap}>
        {STAGE_CODES.map((code) => {
          const st = project.stages[code].status
          const f = stageFraction(project, code)
          return (
            <li key={code} title={`${code} ${stageName(c, code)} - ${c.status[st]}`}>
              <span className="block h-2 overflow-hidden rounded-full bg-line">
                <span className={`block h-full rounded-full ${st === 'done' ? 'bg-navy' : 'bg-accent-500'}`} style={{ width: `${Math.round(f * 100)}%` }} />
              </span>
              <span className={`mt-1 block text-center text-[9px] font-extrabold ${st === 'in_progress' ? 'text-accent-600' : st === 'done' ? 'text-navy' : 'text-muted-2'}`}>{code}</span>
            </li>
          )
        })}
      </ol>
      <p className="mt-1 text-[11px] text-muted-2">{c.board.stagesDone(done, STAGE_CODES.length)}</p>
    </div>
  )
}
