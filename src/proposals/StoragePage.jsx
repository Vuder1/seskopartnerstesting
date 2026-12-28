import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { EmptyState, SearchInput, Tabs } from '../components/ui.jsx'
import { Editable, Panel, ReadOnlyCtx, RoleSwitch, Tag, timeAgo } from './parts.jsx'
import { freeQty, stockState, useHubStore } from './hubStore.jsx'

// Storage / Inventory, first version (handoff, section 4). Stock is entered
// by hand for now; later it is seeded from the production Excel sheets and
// linked to released BOMs. Production and Logistics see the full detail,
// Sales + Engineering only the availability, clients never see raw stock.

const CATS = ['all', 'profiles', 'glass', 'hardware', 'units', 'crates']
const STEP = { bars: 6, panes: 4, sets: 10, m: 50, units: 1, crates: 1 }
const STATE_TONE = { ok: 'ok', low: 'warn', short: 'accent', reserved: 'muted' }

function Kpi({ label, value, tone }) {
  const color = tone === 'bad' ? 'text-accent-600' : tone === 'warn' ? 'text-amber-700' : 'text-navy'
  return (
    <div className="panel px-4 py-3.5">
      <p className="eyebrow">{label}</p>
      <p className={`mt-1 text-[26px] font-extrabold leading-none tracking-[-0.04em] ${color}`}>{value}</p>
    </div>
  )
}

function Shortages() {
  const { inventory, projects, c } = useHubStore()
  const s = c.storage
  const lines = inventory.filter((it) => freeQty(it) < 0)
  return (
    <Panel eyebrow={s.shortages} right={lines.length ? <Tag tone="accent">{lines.length}</Tag> : <Tag tone="ok">0</Tag>}>
      {lines.length === 0 ? (
        <p className="text-[12px] text-muted">{s.shortagesEmpty}</p>
      ) : (
        <ul className="grid gap-2">
          {lines.map((it) => {
            const pids = Object.keys(it.alloc)
            return (
              <li key={it.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-accent-500/25 bg-accent-soft px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[12px] font-semibold leading-snug text-navy-900">
                    {s.shortLine(it.name, -freeQty(it), it.unit, pids.map((pid) => projects[pid]?.name).filter(Boolean).join(', '))}
                  </p>
                  {it.onOrder > 0 && <p className="mt-0.5 text-[11px] text-muted">{s.coverage(it.onOrder, it.unit)}{it.onOrder >= -freeQty(it) ? ' ✓' : ''}</p>}
                </div>
                <span className="flex flex-wrap gap-1">
                  {pids.map((pid) => (
                    <NavLink key={pid} to={`/admin/projects/${pid}`} className="text-[11px] font-extrabold text-navy hover:text-accent-600">
                      {projects[pid]?.name} →
                    </NavLink>
                  ))}
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}

function AllocChips({ it }) {
  const { projects } = useHubStore()
  const entries = Object.entries(it.alloc)
  if (!entries.length) return <span className="text-muted-2">-</span>
  return (
    <span className="flex flex-wrap gap-1">
      {entries.map(([pid, q]) => (
        <NavLink key={pid} to={`/admin/projects/${pid}`} title={projects[pid]?.name} className="inline-flex max-w-[160px] items-center gap-1 rounded-full bg-navy-soft px-2 py-0.5 text-[10px] font-bold text-navy hover:bg-navy hover:text-white">
          <span className="truncate">{projects[pid]?.name}</span><span className="flex-none">{q}</span>
        </NavLink>
      ))}
    </span>
  )
}

function StockTable({ rows, canEdit }) {
  const { c, adjustStock, consumeStock, receiveStock, setStockField } = useHubStore()
  const s = c.storage
  const th = 'px-3 py-2 font-bold whitespace-nowrap'
  return (
    <div className="overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-[820px] text-left text-[12px]">
        <thead className="bg-surface-soft text-muted-2">
          <tr>
            <th className={th}>{s.cols.item}</th><th className={th}>{s.cols.loc}</th>
            <th className={`${th} text-right`}>{s.cols.onHand}</th><th className={th}>{s.cols.alloc}</th><th className={`${th} text-right`}>{s.cols.free}</th>
            <th className={`${th} text-right`}>{s.cols.onOrder}</th>{canEdit && <th className={th} />}
          </tr>
        </thead>
        <tbody className="divide-y divide-line bg-white">
          <ReadOnlyCtx.Provider value={!canEdit}>
            {rows.map((it) => {
              const st = stockState(it)
              const free = freeQty(it)
              const step = STEP[it.unit] || 1
              return (
                <tr key={it.id} className="align-middle">
                  <td className="min-w-[200px] px-3 py-2">
                    <p className="font-bold text-navy">{it.name}</p>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.1em] text-muted-2">{s.cats[it.cat]}</p>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5">
                    <Editable value={it.loc} onSave={(v) => setStockField(it.id, 'loc', v)} className="!py-0.5 !text-[12px] font-mono" />
                    <span className="flex items-center gap-1 font-mono text-[10px] text-muted-2"><Icon name="layers" className="h-3 w-3" />{it.batch}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-1.5 text-right">
                    <Editable type="number" wrap value={it.onHand} display={`${it.onHand} ${it.unit}`} onSave={(v) => adjustStock(it.id, v)} className="!py-0.5 !text-[12px]" />
                    {it.consumed > 0 && <span className="block text-[10px] text-muted-2">{s.used(it.consumed)}</span>}
                  </td>
                  <td className="px-3 py-2"><AllocChips it={it} /></td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <span className={`font-extrabold ${st === 'short' ? 'text-accent-600' : st === 'low' ? 'text-amber-700' : 'text-ok'}`}>{free}</span>
                    <span className="ml-1.5"><Tag tone={STATE_TONE[st]}>{s.state[st]}</Tag></span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    {it.onOrder > 0 ? (
                      <span className="inline-flex items-center gap-2">
                        <span className="font-bold text-navy">{it.onOrder}</span>
                        {canEdit && <button type="button" onClick={() => receiveStock(it.id)} className="text-[11px] font-extrabold text-navy hover:text-accent-600">{s.receive}</button>}
                      </span>
                    ) : <span className="text-muted-2">-</span>}
                  </td>
                  {canEdit && (
                    <td className="px-3 py-2 text-right">
                      <button type="button" disabled={it.onHand === 0} onClick={() => consumeStock(it.id, step)} className="btn-outline-dark whitespace-nowrap !px-2.5 !py-1 !text-[11px] disabled:opacity-40">
                        {s.consume} {step}
                      </button>
                    </td>
                  )}
                </tr>
              )
            })}
          </ReadOnlyCtx.Provider>
        </tbody>
      </table>
    </div>
  )
}

function Availability({ rows }) {
  const { c } = useHubStore()
  const s = c.storage
  const byCat = CATS.slice(1).map((cat) => [cat, rows.filter((it) => it.cat === cat)]).filter(([, list]) => list.length)
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {byCat.map(([cat, list]) => (
        <Panel key={cat} eyebrow={s.cats[cat]}>
          <ul className="grid gap-1.5">
            {list.map((it) => {
              const st = stockState(it)
              return (
                <li key={it.id} className="flex items-center justify-between gap-3 rounded-lg bg-surface-soft px-3 py-2">
                  <span className="min-w-0 truncate text-[12px] font-bold text-navy">{it.name}</span>
                  <span className="flex flex-none items-center gap-2 text-[12px]">
                    <span className={`font-bold ${st === 'short' ? 'text-accent-600' : 'text-muted'}`}>{freeQty(it)} {it.unit}</span>
                    <Tag tone={STATE_TONE[st]}>{s.state[st]}</Tag>
                  </span>
                </li>
              )
            })}
          </ul>
        </Panel>
      ))}
    </div>
  )
}

function AddStock({ onDone }) {
  const { c, addStockItem } = useHubStore()
  const s = c.storage
  const [f, setF] = useState({ name: '', cat: 'profiles', unit: 'bars', loc: '', onHand: 0 })
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: k === 'onHand' ? Number(e.target.value) : e.target.value }))
  const field = 'h-9 rounded-lg border border-line bg-white px-2.5 text-[13px] font-semibold text-navy focus:border-navy-2 focus:outline-none'
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); if (!f.name.trim()) return; addStockItem({ ...f, name: f.name.trim() }); onDone() }}
      className="panel mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto] lg:items-end"
    >
      <label className="grid gap-1"><span className="eyebrow">{s.name}</span><input autoFocus value={f.name} onChange={set('name')} className={field} /></label>
      <label className="grid gap-1"><span className="eyebrow">{s.cat}</span>
        <select value={f.cat} onChange={set('cat')} className={field}>{CATS.slice(1).map((k) => <option key={k} value={k}>{s.cats[k]}</option>)}</select>
      </label>
      <label className="grid gap-1"><span className="eyebrow">{s.unit}</span>
        <select value={f.unit} onChange={set('unit')} className={field}>{Object.keys(STEP).map((u) => <option key={u} value={u}>{u}</option>)}</select>
      </label>
      <label className="grid gap-1"><span className="eyebrow">{s.loc}</span><input value={f.loc} onChange={set('loc')} placeholder="A-03-1" className={`${field} font-mono`} /></label>
      <label className="grid gap-1"><span className="eyebrow">{s.qty}</span><input type="number" min="0" value={f.onHand} onChange={set('onHand')} className={field} /></label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={!f.name.trim()} className="btn-primary !px-4 !py-2 !shadow-none disabled:opacity-40">{s.create}</button>
        <button type="button" onClick={onDone} className="text-[12px] font-bold text-muted hover:text-navy">{s.cancel}</button>
      </div>
    </form>
  )
}

function StockLog() {
  const { storageLog, c, locale } = useHubStore()
  const s = c.storage
  return (
    <Panel eyebrow={s.log} className="!p-4">
      <p className="-mt-2 mb-3 text-[11px] text-muted-2">{s.logHint}</p>
      <ol className="grid gap-3">
        {storageLog.slice(0, 8).map((e) => (
          <li key={e.id} className="flex gap-3">
            <span className={`mt-1.5 h-2 w-2 flex-none rounded-full ${e.kind === 'consume' ? 'bg-navy' : e.kind === 'receive' ? 'bg-ok' : 'bg-muted-2'}`} />
            <div className="min-w-0">
              <p className="text-[12px] font-semibold leading-snug text-navy-900">{s.ev[e.kind](e)}</p>
              <p className="mt-0.5 text-[10px] text-muted-2">{e.author} · {timeAgo(e.ts, locale)}</p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}

export default function StoragePage() {
  const { inventory, role, c } = useHubStore()
  const s = c.storage
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const full = role === 'owner' || role === 'production' || role === 'logistics'

  const rows = inventory.filter((it) => (cat === 'all' || it.cat === cat) && (!q || `${it.name} ${it.loc} ${it.batch}`.toLowerCase().includes(q.toLowerCase())))
  const shortCount = inventory.filter((it) => stockState(it) === 'short').length
  const lowCount = inventory.filter((it) => stockState(it) === 'low').length

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <RoleSwitch />
        {full && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => window.alert(s.importNote)} className="btn-outline-dark !px-3.5 !py-2 !text-[12px]">
              <Icon name="upload" className="h-4 w-4" />{s.importXls}
            </button>
            <button type="button" onClick={() => setAdding((v) => !v)} className="btn-primary !px-3.5 !py-2 !text-[12px]">
              <Icon name="plus" className="h-4 w-4" />{s.add}
            </button>
          </div>
        )}
      </div>

      {full && adding && <AddStock onDone={() => setAdding(false)} />}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label={s.kpi.items} value={inventory.length} />
        <Kpi label={s.kpi.short} value={shortCount} tone={shortCount ? 'bad' : undefined} />
        <Kpi label={s.kpi.low} value={lowCount} tone={lowCount ? 'warn' : undefined} />
        <Kpi label={s.kpi.onOrder} value={inventory.filter((it) => it.onOrder > 0).length} />
      </div>

      <div className="grid grid-cols-1 gap-5 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-4">
          <Shortages />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="max-w-full overflow-x-auto pb-1">
              <Tabs className="min-w-max" items={CATS.map((k) => ({ key: k, label: s.cats[k] }))} value={cat} onChange={setCat} />
            </div>
            <SearchInput value={q} onChange={setQ} placeholder={s.search} className="w-full sm:w-64" />
          </div>
          {rows.length === 0 ? (
            <EmptyState>-</EmptyState>
          ) : full ? (
            <StockTable rows={rows} canEdit />
          ) : (
            <>
              <p className="flex items-start gap-2 rounded-xl border border-navy/15 bg-navy-soft px-4 py-2.5 text-[12px] font-semibold text-navy">
                <Icon name="eye" className="mt-0.5 h-4 w-4 flex-none" />{s.availabilityHint}
              </p>
              <Availability rows={rows} />
            </>
          )}
        </div>

        <aside className="grid content-start gap-5 md:grid-cols-2 2xl:sticky 2xl:top-6 2xl:grid-cols-1 2xl:self-start">
          {full && <StockLog />}
          <Panel eyebrow={s.flowTitle} className="!p-4">
            <ol className="grid gap-2">
              {s.flow.map((step, i) => (
                <li key={step} className="flex items-start gap-2.5 text-[12px] font-semibold leading-snug text-navy">
                  <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-navy-soft text-[10px] font-extrabold text-navy">{i + 1}</span>{step}
                </li>
              ))}
            </ol>
          </Panel>
          <p className="flex items-start gap-2 px-1 text-[11px] text-muted-2 md:col-span-2 2xl:col-span-1"><Icon name="lock" className="mt-0.5 h-3 w-3 flex-none" />{s.noAccess.split('.')[0]}.</p>
        </aside>
      </div>
      <p className="mt-6 text-center text-[11px] text-muted-2">{c.legend}</p>
    </div>
  )
}
