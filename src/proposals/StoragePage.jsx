import { useEffect, useMemo, useState } from 'react'
import { NavLink } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { SearchInput, Tabs } from '../components/ui.jsx'
import { Panel, RoleSwitch, Tag, timeAgo } from './parts.jsx'
import {
  CAT_UNITS, STOCK_CATS, STOCK_STATUSES, allowedMoves, localText, projectProgress, stockTitle, storageAccess, useHubStore,
} from './hubStore.jsx'

// Storage: raw material only (profile bars, glass, accessories), managed by
// hand. Every line is one quantity in one location with one status. Owner,
// Production and Logistics edit; Sales + Engineering see everything and can
// reserve or release. Clients never see this page. QR is a plain field until
// scanning is built.

const STATUS_TONE = { free: 'ok', reserved: 'navy', inUse: 'warn' }
const STATUS_DOT = { free: 'bg-ok', reserved: 'bg-navy', inUse: 'bg-amber-500' }
const CAT_ICON = { bars: 'layers', glass: 'dashboard', acc: 'settings' }
const fmtQty = (n, locale) => Number(n).toLocaleString(locale === 'pl' ? 'pl-PL' : 'en-GB', { maximumFractionDigits: 2 })

function details(it, locale) {
  if (it.cat === 'bars') return [it.system, it.length ? `${fmtQty(it.length, locale)} m` : null, it.ral].filter(Boolean).join(' · ')
  if (it.cat === 'glass') return it.dims ? `${it.dims} mm` : ''
  return ''
}

function useStorage() {
  const store = useHubStore()
  const access = storageAccess(store.role)
  const activeProjects = store.order.map((id) => ({ id, ...store.projects[id] })).filter((p) => projectProgress(p) < 1)
  return { ...store, access, s: store.c.storage, activeProjects }
}

function StatusTag({ status, s }) {
  return <Tag tone={STATUS_TONE[status]}>{s.status[status]}</Tag>
}

function ProjectLink({ pid, projects }) {
  const p = projects[pid]
  if (!p) return null
  return (
    <NavLink to={`/admin/projects/${pid}`} className="inline-flex max-w-full items-center gap-1 text-[12px] font-bold text-navy hover:text-accent-600">
      <Icon name="projects" className="h-3.5 w-3.5 flex-none" /><span className="truncate">{p.name}</span><span className="flex-none">→</span>
    </NavLink>
  )
}

// ---------- modal shell ----------
function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-900/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label={title} className="panel w-full max-w-lg p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 className="text-[17px] font-extrabold tracking-[-0.03em] text-navy">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="text-muted-2 hover:text-navy"><Icon name="x" className="h-5 w-5" /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

const fieldCls = 'h-10 w-full rounded-lg border border-line bg-white px-3 text-[14px] font-semibold text-navy focus:border-navy-2 focus:outline-none disabled:bg-surface-soft disabled:text-muted'
function Field({ label, children, wide }) {
  return <label className={`grid gap-1 ${wide ? 'sm:col-span-2' : ''}`}><span className="eyebrow">{label}</span>{children}</label>
}

// ---------- add / edit ----------
function StockForm({ line, onClose }) {
  const { s, locale, addStock, editStock, removeStock, activeProjects } = useStorage()
  const [f, setF] = useState(() => (line
    ? { system: '', length: '', ral: '', glassType: '', dims: '', ...line, name: localText(line.name, locale), pid: line.pid ?? '' }
    : { cat: 'bars', code: '', name: '', system: '', length: 6.5, ral: '', glassType: '', dims: '', qty: 0, unit: 'pcs', loc: '', status: 'free', pid: '', qr: '' }))
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const setCat = (e) => { const cat = e.target.value; setF((x) => ({ ...x, cat, unit: CAT_UNITS[cat][0] })) }
  const needsProject = f.status !== 'free'
  const titleOk = f.cat === 'glass' ? f.glassType.trim() : f.name.trim()
  const valid = f.code.trim() && titleOk && f.loc.trim() && f.qty !== '' && Number(f.qty) >= 0 && (!needsProject || f.pid)

  function submit(e) {
    e.preventDefault()
    if (!valid) return
    const name = f.name.trim()
    const out = {
      cat: f.cat, code: f.code.trim(), qty: Number(f.qty), unit: f.unit, loc: f.loc.trim().toUpperCase(),
      status: f.status, pid: needsProject ? Number(f.pid) : null, qr: f.qr.trim(),
      // Keep the two-language seed name unless it was actually changed.
      name: f.cat === 'glass' ? '' : (line && localText(line.name, locale) === name ? line.name : name),
      ...(f.cat === 'bars' ? { system: f.system.trim(), length: f.length === '' || f.length == null ? null : Number(f.length), ral: f.ral.trim() } : {}),
      ...(f.cat === 'glass' ? { glassType: f.glassType.trim(), dims: f.dims.trim() } : {}),
    }
    if (line) editStock(line.id, out)
    else addStock(out)
    onClose()
  }

  return (
    <Modal title={line ? s.editTitle : s.addTitle} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
        <Field label={s.f.cat}>
          <select value={f.cat} onChange={setCat} disabled={!!line} className={fieldCls}>
            {STOCK_CATS.map((k) => <option key={k} value={k}>{s.cats[k]}</option>)}
          </select>
        </Field>
        <Field label={s.f.code}><input autoFocus={!line} value={f.code} onChange={set('code')} placeholder="AP-MB86-F60" className={`${fieldCls} font-mono`} /></Field>
        {f.cat === 'glass' ? (
          <>
            <Field label={s.f.glassType} wide><input value={f.glassType} onChange={set('glassType')} placeholder="44.2 / 16 argon / 33.1" className={fieldCls} /></Field>
            <Field label={s.f.dims} wide><input value={f.dims} onChange={set('dims')} placeholder="1500 × 2800" className={fieldCls} /></Field>
          </>
        ) : (
          <Field label={s.f.name} wide><input value={f.name} onChange={set('name')} className={fieldCls} /></Field>
        )}
        {f.cat === 'bars' && (
          <>
            <Field label={s.f.system}><input value={f.system} onChange={set('system')} placeholder="Aluprof MB-86 SI" className={fieldCls} /></Field>
            <Field label={s.f.ral}><input value={f.ral} onChange={set('ral')} placeholder="RAL 7016" className={fieldCls} /></Field>
            <Field label={s.f.length}><input type="number" step="0.1" min="0" value={f.length ?? ''} onChange={set('length')} className={fieldCls} /></Field>
          </>
        )}
        <Field label={s.f.qty}>
          <div className="flex gap-2">
            <input type="number" min="0" step="any" value={f.qty} onChange={set('qty')} className={fieldCls} />
            <select value={f.unit} onChange={set('unit')} aria-label={s.f.unit} className={`${fieldCls} !w-24 flex-none`}>
              {CAT_UNITS[f.cat].map((u) => <option key={u} value={u}>{s.units[u]}</option>)}
            </select>
          </div>
        </Field>
        <Field label={s.f.loc}><input value={f.loc} onChange={set('loc')} placeholder="R01-A3" className={`${fieldCls} font-mono uppercase`} /></Field>
        <Field label={s.f.status}>
          <select value={f.status} onChange={set('status')} className={fieldCls}>
            {STOCK_STATUSES.map((k) => <option key={k} value={k}>{s.status[k]}</option>)}
          </select>
        </Field>
        {needsProject && (
          <Field label={s.f.project} wide>
            <select value={f.pid} onChange={set('pid')} className={fieldCls}>
              <option value="">{s.pickProject}</option>
              {activeProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        )}
        <Field label={<span className="inline-flex items-center gap-1.5">{s.f.qr}<Tag>{s.qrSoon}</Tag></span>} wide>
          <input value={f.qr} onChange={set('qr')} placeholder="-" className={`${fieldCls} font-mono`} />
          <span className="text-[11px] text-muted-2">{s.qrStandby}</span>
        </Field>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
          {line ? (
            <button type="button" onClick={() => { if (window.confirm(s.removeConfirm)) { removeStock(line.id); onClose() } }} className="inline-flex items-center gap-1.5 text-[12px] font-bold text-accent-600 hover:text-accent-700">
              <Icon name="trash" className="h-4 w-4" />{s.remove}
            </button>
          ) : <span />}
          <div className="flex items-center gap-3">
            <button type="button" onClick={onClose} className="text-[13px] font-bold text-muted hover:text-navy">{s.cancel}</button>
            <button type="submit" disabled={!valid} className="btn-primary !px-5 !py-2.5 !shadow-none disabled:opacity-40">{line ? s.save : s.create}</button>
          </div>
        </div>
      </form>
    </Modal>
  )
}

// ---------- status move ----------
function MoveForm({ line, onClose }) {
  const { s, locale, access, moveStock, activeProjects } = useStorage()
  const targets = allowedMoves(access, line.status)
  const [to, setTo] = useState(targets[0])
  const [qty, setQty] = useState(line.qty)
  const [pid, setPid] = useState(line.pid ?? activeProjects[0]?.id ?? '')
  const needsProject = to === 'reserved' || to === 'inUse'
  const n = Number(qty)
  const valid = n > 0 && n <= line.qty && (!needsProject || pid)
  return (
    <Modal title={s.move} onClose={onClose}>
      <div className="mb-4 rounded-xl bg-surface-soft px-4 py-3">
        <p className="font-mono text-[11px] font-bold text-muted-2">{line.code} · {line.loc}</p>
        <p className="text-[14px] font-extrabold text-navy">{stockTitle(line, locale)}</p>
        <p className="mt-1 flex items-center gap-2 text-[12px] text-muted"><StatusTag status={line.status} s={s} />{fmtQty(line.qty, locale)} {s.units[line.unit]}</p>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (valid) { moveStock(line.id, n, to, needsProject ? Number(pid) : null); onClose() } }} className="grid gap-3">
        <fieldset className="grid gap-1.5">
          <legend className="eyebrow mb-1">{s.moveTo}</legend>
          {targets.map((k) => (
            <label key={k} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-[13px] font-bold ${to === k ? 'border-navy bg-navy-soft text-navy' : 'border-line text-muted hover:border-navy/40'}`}>
              <input type="radio" name="to" value={k} checked={to === k} onChange={() => setTo(k)} />
              {k !== 'out' && <span className={`h-2 w-2 rounded-full ${STATUS_DOT[k]}`} />}{s.to[k]}
            </label>
          ))}
        </fieldset>
        {needsProject && (
          <Field label={s.f.project}>
            <select value={pid} onChange={(e) => setPid(e.target.value)} className={fieldCls}>
              <option value="">{s.pickProject}</option>
              {activeProjects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
        )}
        <Field label={`${s.moveQty} (max ${fmtQty(line.qty, locale)} ${s.units[line.unit]})`}>
          <input type="number" min="0" max={line.qty} step="any" value={qty} onChange={(e) => setQty(e.target.value)} className={fieldCls} />
        </Field>
        <div className="mt-1 flex items-center justify-end gap-3">
          <button type="button" onClick={onClose} className="text-[13px] font-bold text-muted hover:text-navy">{s.cancel}</button>
          <button type="submit" disabled={!valid} className="btn-primary !px-5 !py-2.5 !shadow-none disabled:opacity-40">{s.doMove}</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------- list views ----------
function LineActions({ line, onMove, onEdit, compact }) {
  const { s, access } = useStorage()
  const canMove = allowedMoves(access, line.status).length > 0
  const btn = `btn-outline-dark whitespace-nowrap ${compact ? '!px-2.5 !py-1 !text-[11px]' : '!px-3 !py-1.5 !text-[12px]'}`
  return (
    <span className="flex flex-wrap justify-end gap-2">
      {canMove && <button type="button" onClick={() => onMove(line)} className={btn}>{s.move}</button>}
      {access === 'edit' && (
        <button type="button" onClick={() => onEdit(line)} aria-label={s.edit} title={s.edit} className={btn}>
          <Icon name="pencil" className="h-3.5 w-3.5" />{!compact && s.edit}
        </button>
      )}
    </span>
  )
}

function QrCell({ line, s }) {
  return (
    <span className={`inline-flex min-w-0 items-center gap-1.5 font-mono text-[11px] ${line.qr ? 'text-navy' : 'text-muted-2'}`} title={s.qrStandby}>
      <Icon name="qr" className="h-3.5 w-3.5 flex-none" /><span className="truncate">{line.qr || s.qrNone}</span>
    </span>
  )
}

function StockCard({ line, onMove, onEdit }) {
  const { s, locale, projects } = useStorage()
  const d = details(line, locale)
  return (
    <article className="panel flex flex-col p-4" data-line={line.id}>
      <div className="flex items-start justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-2">
          <Icon name={CAT_ICON[line.cat]} className="h-3.5 w-3.5 flex-none" /><span className="truncate">{s.cats[line.cat]} · <span className="font-mono normal-case tracking-normal">{line.code}</span></span>
        </p>
        <StatusTag status={line.status} s={s} />
      </div>
      <h3 className="mt-1.5 text-[15px] font-extrabold leading-snug tracking-[-0.02em] text-navy">{stockTitle(line, locale)}</h3>
      {d && <p className="mt-0.5 text-[12px] font-semibold text-muted">{d}</p>}
      <div className="mt-3 flex items-end justify-between gap-3">
        <div>
          <p className="eyebrow">{s.f.qty}</p>
          <p className="text-[26px] font-extrabold leading-none tracking-[-0.04em] text-navy">{fmtQty(line.qty, locale)} <span className="text-[13px] font-bold tracking-normal text-muted">{s.units[line.unit]}</span></p>
        </div>
        <div className="text-right">
          <p className="eyebrow">{s.f.loc}</p>
          <p className="inline-flex items-center gap-1 font-mono text-[15px] font-bold text-navy"><Icon name="pin" className="h-3.5 w-3.5 text-muted-2" />{line.loc}</p>
        </div>
      </div>
      {line.pid && <div className="mt-3 rounded-lg bg-surface-soft px-3 py-2"><ProjectLink pid={line.pid} projects={projects} /></div>}
      <div className="flex-1" />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <QrCell line={line} s={s} />
        <LineActions line={line} onMove={onMove} onEdit={onEdit} />
      </div>
    </article>
  )
}

function StockTable({ rows, onMove, onEdit }) {
  const { s, locale, projects } = useStorage()
  const th = 'px-3 py-2.5 font-bold whitespace-nowrap'
  return (
    <div className="overflow-x-auto rounded-xl border border-line bg-white">
      <table className="w-full min-w-[900px] text-left text-[13px]">
        <thead className="bg-surface-soft text-[11px] uppercase tracking-[0.06em] text-muted-2">
          <tr>
            <th className={th}>{s.f.name}</th><th className={th}>{s.f.cat}</th><th className={`${th} text-right`}>{s.f.qty}</th>
            <th className={th}>{s.f.loc}</th><th className={th}>{s.f.status}</th><th className={th}>{s.f.project}</th><th className={th}>QR</th>
            <th className={`${th} text-right`}>{s.actions}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((line) => {
            const d = details(line, locale)
            return (
              <tr key={line.id} className="align-middle" data-line={line.id}>
                <td className="min-w-[220px] px-3 py-2.5">
                  <p className="font-bold leading-snug text-navy">{stockTitle(line, locale)}</p>
                  <p className="font-mono text-[11px] text-muted-2">{line.code}{d && <span className="font-sans"> · {d}</span>}</p>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-muted">{s.cats[line.cat]}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-right"><span className="text-[15px] font-extrabold text-navy">{fmtQty(line.qty, locale)}</span> <span className="text-muted">{s.units[line.unit]}</span></td>
                <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold text-navy">{line.loc}</td>
                <td className="px-3 py-2.5"><StatusTag status={line.status} s={s} /></td>
                <td className="max-w-[200px] px-3 py-2.5">{line.pid ? <ProjectLink pid={line.pid} projects={projects} /> : <span className="text-muted-2">-</span>}</td>
                <td className="max-w-[130px] px-3 py-2.5"><QrCell line={line} s={s} /></td>
                <td className="px-3 py-2.5"><LineActions line={line} onMove={onMove} onEdit={onEdit} compact /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function StockLog() {
  const { storageLog, s, locale, projects } = useStorage()
  return (
    <Panel eyebrow={s.log} className="!p-4">
      <p className="-mt-2 mb-3 text-[11px] text-muted-2">{s.logHint}</p>
      <ol className="grid gap-3">
        {storageLog.slice(0, 8).map((e) => {
          const text = s.ev[e.kind]?.({
            ...e, name: localText(e.name, locale), unit: s.units[e.unit] || e.unit,
            from: s.status[e.from] || e.from, to: s.status[e.to] || e.to, project: e.pid ? projects[e.pid]?.name : '',
            fields: (e.keys || []).map((k) => (s.f[k] || k).toLowerCase()).join(', '),
          })
          return (
            <li key={e.id} className="flex gap-3">
              <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${STATUS_DOT[e.to] || 'bg-muted-2'}`} />
              <div className="min-w-0">
                <p className="text-[12px] font-semibold leading-snug text-navy-900">{text}</p>
                <p className="mt-0.5 text-[10px] text-muted-2">{e.author} · {timeAgo(e.ts, locale)}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Panel>
  )
}

// ---------- page ----------
export default function StoragePage() {
  const { inventory, s, c, locale, access, projects } = useStorage()
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('all')
  const [loc, setLoc] = useState('all')
  const [q, setQ] = useState('')
  const [view, setView] = useState('cards')
  const [editing, setEditing] = useState(null) // a line, or 'new'
  const [moving, setMoving] = useState(null)

  const locations = useMemo(() => [...new Set(inventory.map((it) => it.loc))].sort(), [inventory])
  const inCat = inventory.filter((it) => cat === 'all' || it.cat === cat)
  const needle = q.trim().toLowerCase()
  const rows = inCat
    .filter((it) => (status === 'all' || it.status === status) && (loc === 'all' || it.loc === loc))
    .filter((it) => !needle || [it.code, stockTitle(it, locale), it.system, it.ral, it.dims, it.loc, it.qr, it.pid && projects[it.pid]?.name]
      .filter(Boolean).join(' ').toLowerCase().includes(needle))
    .sort((a, b) => STOCK_CATS.indexOf(a.cat) - STOCK_CATS.indexOf(b.cat) || a.code.localeCompare(b.code) || STOCK_STATUSES.indexOf(a.status) - STOCK_STATUSES.indexOf(b.status))
  const filtered = cat !== 'all' || status !== 'all' || loc !== 'all' || !!needle
  const clear = () => { setCat('all'); setStatus('all'); setLoc('all'); setQ('') }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <RoleSwitch />
        {access === 'edit' && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.alert(s.importNote)} className="btn-outline-dark !px-3.5 !py-2 !text-[12px]">
              <Icon name="upload" className="h-4 w-4" />{s.importXls}
            </button>
            <button type="button" onClick={() => setEditing('new')} className="btn-primary !px-3.5 !py-2 !text-[12px]">
              <Icon name="plus" className="h-4 w-4" />{s.add}
            </button>
          </div>
        )}
      </div>

      {access === 'reserve' && (
        <p className="mb-5 flex items-start gap-2 rounded-xl border border-navy/15 bg-navy-soft px-4 py-2.5 text-[12px] font-semibold text-navy">
          <Icon name="eye" className="mt-0.5 h-4 w-4 flex-none" />{s.reserveOnly}
        </p>
      )}

      {/* The status summary doubles as the status filter. */}
      <div className="mb-5 grid grid-cols-3 gap-3">
        {STOCK_STATUSES.map((k) => {
          const n = inCat.filter((it) => it.status === k).length
          const on = status === k
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setStatus(on ? 'all' : k)} data-status={k}
              className={`panel px-4 py-3.5 text-left transition-colors ${on ? '!border-navy ring-2 ring-navy/10' : 'hover:border-navy/30'}`}>
              <p className="eyebrow flex items-center gap-1.5"><span className={`h-2 w-2 flex-none rounded-full ${STATUS_DOT[k]}`} />{s.status[k]}</p>
              <p className="mt-1 text-[26px] font-extrabold leading-none tracking-[-0.04em] text-navy">{n}</p>
              <p className="mt-1 hidden text-[11px] text-muted-2 sm:block">{s.statusHint[k]}</p>
            </button>
          )
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <div className="max-w-full overflow-x-auto pb-1">
            <Tabs className="min-w-max" value={cat} onChange={setCat}
              items={['all', ...STOCK_CATS].map((k) => ({ key: k, label: `${s.cats[k]} · ${k === 'all' ? inventory.length : inventory.filter((it) => it.cat === k).length}` }))} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder={s.search} className="w-full sm:w-72" />
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={s.f.status} className={`${fieldCls} !w-auto`}>
              {['all', ...STOCK_STATUSES].map((k) => <option key={k} value={k}>{s.status[k]}</option>)}
            </select>
            <select value={loc} onChange={(e) => setLoc(e.target.value)} aria-label={s.f.loc} className={`${fieldCls} !w-auto font-mono`}>
              <option value="all">{s.allLocs}</option>
              {locations.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            {filtered && <button type="button" onClick={clear} className="px-2 text-[12px] font-bold text-muted hover:text-navy">{s.clear}</button>}
            <span className="ml-auto flex items-center gap-3">
              <span className="text-[12px] font-semibold text-muted-2">{s.shown(rows.length, inventory.length)}</span>
              <span className="inline-flex rounded-lg border border-line bg-white p-0.5">
                {['cards', 'table'].map((v) => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
                    className={`rounded-md px-3 py-1.5 text-[12px] font-bold ${view === v ? 'bg-navy text-white' : 'text-muted hover:text-navy'}`}>{s.view[v]}</button>
                ))}
              </span>
            </span>
          </div>

          {rows.length === 0 ? (
            <div className="panel grid place-items-center gap-2 px-6 py-12 text-center">
              <p className="text-[13px] font-semibold text-muted">{s.empty}</p>
              {filtered && <button type="button" onClick={clear} className="text-[12px] font-extrabold text-navy hover:text-accent-600">{s.clear}</button>}
            </div>
          ) : view === 'cards' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {rows.map((line) => <StockCard key={line.id} line={line} onMove={setMoving} onEdit={setEditing} />)}
            </div>
          ) : (
            <StockTable rows={rows} onMove={setMoving} onEdit={setEditing} />
          )}
        </div>

        <aside className="grid content-start gap-5 md:grid-cols-2 2xl:sticky 2xl:top-6 2xl:grid-cols-1 2xl:self-start">
          <StockLog />
          <Panel eyebrow={s.flowTitle} className="!p-4">
            <ol className="grid gap-2">
              {s.flow.map((step, i) => (
                <li key={step} className="flex items-start gap-2.5 text-[12px] font-semibold leading-snug text-navy">
                  <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-navy-soft text-[10px] font-extrabold text-navy">{i + 1}</span>{step}
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-start gap-2 border-t border-line pt-3 text-[11px] text-muted-2"><Icon name="qr" className="mt-0.5 h-3.5 w-3.5 flex-none" />{s.qrStandby}</p>
          </Panel>
          <p className="flex items-start gap-2 px-1 text-[11px] text-muted-2 md:col-span-2 2xl:col-span-1"><Icon name="lock" className="mt-0.5 h-3 w-3 flex-none" />{s.internal}</p>
        </aside>
      </div>
      <p className="mt-6 text-center text-[11px] text-muted-2">{c.legend}</p>

      {editing && <StockForm line={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      {moving && <MoveForm line={moving} onClose={() => setMoving(null)} />}
    </div>
  )
}
