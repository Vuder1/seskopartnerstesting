import { useEffect, useRef, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { ProgressBar } from '../components/ui.jsx'
import { Editable, Panel, ReadOnlyCtx, Tag, daysUntil, fmtDate, fmtTileValue, tileLabel, tileRead, tileTotalRead } from './parts.jsx'
import { KICKOFF_FIELDS, LEVELS, STAFF_ROLES, tileLevel, useHub } from './hubStore.jsx'

// Key facts / key dates as tiles. The owner adds, renames and removes them
// and decides per job role who sees and who edits each one.

const TILE_TYPES = ['text', 'number', 'money', 'date', 'progress']
const LEVEL_TONE = { none: 'text-muted-2', view: 'text-navy', edit: 'text-ok' }

function LevelSwitch({ value, onChange, c }) {
  return (
    <div className="inline-grid grid-flow-col gap-0.5 rounded-lg border border-line bg-[#d3dce7] p-0.5" role="group">
      {LEVELS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={value === l}
          onClick={() => onChange(l)}
          className={`h-6 rounded-md px-2 text-[10px] font-extrabold transition-colors ${value === l ? `bg-white shadow-[0_2px_9px_rgba(26,45,66,0.08)] ${LEVEL_TONE[l]}` : 'text-muted hover:text-navy'}`}
        >
          {c.access[l]}
        </button>
      ))}
    </div>
  )
}

function useDismiss(open, onClose) {
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && onClose()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])
  return ref
}

function TileSettings({ tile, onClose }) {
  const { c, setTileAccess, toggleTilePin, removeTile } = useHub()
  const ref = useDismiss(true, onClose)
  const name = tileLabel(tile, c)
  return (
    <div ref={ref} className="absolute right-2 top-10 z-30 w-[290px] max-w-[calc(100vw-48px)] rounded-xl border border-line bg-white p-3.5 shadow-[0_18px_40px_rgba(26,45,66,0.18)]">
      <p className="eyebrow">{c.tiles.settings}</p>
      <p className="mt-0.5 truncate text-[13px] font-extrabold text-navy">{name}</p>
      <p className="mt-3 text-[11px] font-bold text-muted">{c.tiles.who}</p>
      <ul className="mt-1.5 grid gap-1.5">
        {STAFF_ROLES.map((r) => (
          <li key={r} className="flex items-center justify-between gap-2">
            <span className="min-w-0 truncate text-[12px] font-semibold text-navy">{c.roles[r]}</span>
            <LevelSwitch value={tile.access[r] || 'none'} onChange={(l) => setTileAccess(tile.id, r, l)} c={c} />
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[10px] text-muted-2">{c.tiles.ownerAlways}</p>
      <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-line pt-3 text-[12px] font-semibold text-navy">
        <input type="checkbox" checked={tile.pinned} onChange={() => toggleTilePin(tile.id)} className="h-4 w-4 accent-[#1a2d42]" />
        {c.tiles.pin}
      </label>
      <button
        type="button"
        onClick={() => { if (window.confirm(c.tiles.removeConfirm(name))) removeTile(tile.id) }}
        className="mt-3 inline-flex items-center gap-1.5 text-[12px] font-extrabold text-red-600 hover:underline"
      >
        <Icon name="trash" className="h-3.5 w-3.5" />{c.tiles.remove}
      </button>
    </div>
  )
}

function Stepper({ onMinus, onPlus }) {
  const cls = 'grid h-7 w-7 place-items-center rounded-lg border border-line bg-white text-[15px] font-bold text-navy hover:bg-navy-soft'
  return (
    <span className="inline-flex gap-1">
      <button type="button" onClick={onMinus} className={cls} aria-label="-1">−</button>
      <button type="button" onClick={onPlus} className={cls} aria-label="+1">+</button>
    </span>
  )
}

function TileValue({ tile, editable }) {
  const { project: p, c, locale, setTileValue, setTileTotal } = useHub()
  const v = tileRead(tile, p)
  const save = (x) => setTileValue(tile.id, x)

  if (tile.type === 'progress') {
    const total = tileTotalRead(tile, p)
    return (
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-baseline gap-1 text-navy">
            <Editable type="number" value={v} display={String(v)} disabled={!editable} onSave={save} className="!text-[20px] !font-extrabold tracking-[-0.03em]" />
            <span className="text-[12px] font-bold text-muted-2">{c.tiles.of}</span>
            <Editable type="number" value={total} display={String(total)} disabled={!editable} onSave={(x) => setTileTotal(tile.id, x)} className="!text-[13px] !text-muted" />
          </span>
          {editable && <Stepper onMinus={() => save(v - 1)} onPlus={() => save(Math.min(total, v + 1))} />}
        </div>
        <ProgressBar value={v} total={total} className="mt-2" />
      </div>
    )
  }
  if (tile.type === 'date') {
    return (
      <>
        <Editable type="date" value={v} display={fmtDate(v, locale)} disabled={!editable} onSave={save} />
        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-2"><Icon name="clock" className="h-3 w-3" />{c.inDays(daysUntil(v))}</p>
      </>
    )
  }
  if (tile.type === 'number' || tile.type === 'money') {
    return <Editable type="number" value={v} display={fmtTileValue(tile.type, v, locale, tile.unit)} disabled={!editable} onSave={save} />
  }
  return <Editable wrap value={v} disabled={!editable} onSave={save} />
}

function accessSummary(tile, c) {
  const by = (l) => STAFF_ROLES.filter((r) => tile.access[r] === l).map((r) => c.roles[r])
  const edit = by('edit')
  const view = by('view')
  return [edit.length ? `${c.access.edit}: ${edit.join(', ')}` : null, view.length ? `${c.access.view}: ${view.join(', ')}` : null].filter(Boolean).join(' · ') || c.access.none
}

export function Tile({ tile }) {
  const { project: p, role, c, renameTile } = useHub()
  const [settings, setSettings] = useState(false)
  const owner = role === 'owner'
  const level = tileLevel(role, tile)
  const locked = KICKOFF_FIELDS.includes(tile.field) && p.kickoff.locked
  const editable = level === 'edit' && !locked

  return (
    <div className={`relative flex min-w-0 flex-col rounded-xl border px-3.5 py-3 ${settings ? 'border-navy/40 bg-white' : 'border-line bg-surface-soft'}`}>
      <div className="flex min-h-[22px] items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          {owner ? (
            <Editable
              value={tileLabel(tile, c)}
              onSave={(x) => renameTile(tile.id, x)}
              className="!py-0.5 !text-[10px] !font-extrabold uppercase tracking-[0.14em] !text-muted-2"
            />
          ) : (
            <p className="eyebrow truncate py-0.5">{tileLabel(tile, c)}</p>
          )}
        </div>
        <span className="flex flex-none items-center gap-1">
          {locked && <span title={c.tiles.lockedKickoff}><Icon name="lock" className="h-3.5 w-3.5 text-ok" /></span>}
          {!owner && level === 'view' && <span title={c.viewOnly}><Icon name="eye" className="h-3.5 w-3.5 text-muted-2" /></span>}
          {owner && (
            <button
              type="button"
              onClick={() => setSettings((v) => !v)}
              aria-expanded={settings}
              title={c.tiles.settings}
              className={`grid h-6 w-6 place-items-center rounded-md transition-colors hover:bg-navy-soft ${settings ? 'bg-navy-soft text-navy' : 'text-muted-2'}`}
            >
              <Icon name="settings" className="h-3.5 w-3.5" />
            </button>
          )}
        </span>
      </div>
      <div className="mt-1 min-w-0 flex-1">
        <ReadOnlyCtx.Provider value={!editable}>
          <TileValue tile={tile} editable={editable} />
        </ReadOnlyCtx.Provider>
      </div>
      {owner && <p className="mt-2 border-t border-line pt-1.5 text-[10px] leading-snug text-muted-2">{accessSummary(tile, c)}</p>}
      {settings && <TileSettings tile={tile} onClose={() => setSettings(false)} />}
    </div>
  )
}

function AddTile({ group }) {
  const { c, addTile } = useHub()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [type, setType] = useState(group === 'dates' ? 'date' : 'text')

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-h-[92px] items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line text-[12px] font-extrabold text-muted transition-colors hover:border-navy/30 hover:bg-white hover:text-navy"
      >
        <Icon name="plus" className="h-4 w-4" />{c.tiles.add}
      </button>
    )
  }
  const submit = (e) => {
    e.preventDefault()
    if (!name.trim()) return
    addTile(group, name.trim(), type)
    setName('')
    setOpen(false)
  }
  return (
    <form onSubmit={submit} className="grid gap-2 rounded-xl border border-navy/30 bg-white px-3.5 py-3">
      <label className="grid gap-1">
        <span className="eyebrow">{c.tiles.name}</span>
        <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={c.tiles.namePlaceholder} maxLength={40} className="h-8 rounded-lg border border-line px-2.5 text-[13px] font-semibold text-navy focus:border-navy-2 focus:outline-none" />
      </label>
      <label className="grid gap-1">
        <span className="eyebrow">{c.tiles.type}</span>
        <select value={type} onChange={(e) => setType(e.target.value)} className="h-8 rounded-lg border border-line bg-white px-2 text-[12px] font-semibold text-navy">
          {TILE_TYPES.map((t) => <option key={t} value={t}>{c.tiles.types[t]}</option>)}
        </select>
      </label>
      <div className="mt-1 flex items-center gap-3">
        <button type="submit" disabled={!name.trim()} className="btn-primary !px-3 !py-1.5 !text-[12px] !shadow-none disabled:opacity-40">{c.tiles.create}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-[12px] font-bold text-muted hover:text-navy">{c.tiles.cancel}</button>
      </div>
    </form>
  )
}

export function TileGrid({ group, title }) {
  const { project, role, c } = useHub()
  const tiles = project.tiles.filter((t) => t.group === group && tileLevel(role, t) !== 'none')
  const owner = role === 'owner'
  if (!owner && tiles.length === 0) return null
  return (
    <Panel eyebrow={title} right={owner ? <Tag>{tiles.length}</Tag> : null}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {tiles.map((t) => <Tile key={t.id} tile={t} />)}
        {owner && <AddTile group={group} />}
      </div>
    </Panel>
  )
}

// Compact, read-only tile for the Projects list.
export function MiniTile({ tile, project, c, locale }) {
  const v = tileRead(tile, project)
  const total = tile.type === 'progress' ? tileTotalRead(tile, project) : undefined
  return (
    <div className="min-w-0 rounded-lg border border-line bg-surface-soft px-2.5 py-2">
      <p className="truncate text-[9px] font-extrabold uppercase tracking-[0.12em] text-muted-2">{tileLabel(tile, c)}</p>
      <p className="mt-0.5 truncate text-[12px] font-bold text-navy">{fmtTileValue(tile.type, v, locale, tile.unit, total)}</p>
      {tile.type === 'progress' && <ProgressBar value={v} total={total} className="mt-1.5 !h-1" />}
    </div>
  )
}
