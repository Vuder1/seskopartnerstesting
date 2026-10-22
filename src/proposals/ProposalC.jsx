import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import { ProgressBar, Tabs } from '../components/ui.jsx'
import {
  AttentionList, DateCard, Editable, EventFeed, Panel, SavedIndicator, Tag, currentStage, fmtDate, stageName,
} from './parts.jsx'
import { STAGE_CODES } from './copy.js'
import { useHub } from './hubStore.jsx'

const DAY = 864e5
const atMidnight = (iso) => new Date(iso + 'T00:00:00').getTime()
const PHASE_COLORS = ['bg-[#9fb3cc]', 'bg-navy', 'bg-accent-500', 'bg-[#6f8fb8]', 'bg-[#cbd5e1]']

function Timeline() {
  const { project: p, c, locale } = useHub()
  const today = new Date(new Date().toDateString()).getTime()
  const points = [atMidnight(p.cnc_start), atMidnight(p.ready_at_plant), atMidnight(p.container_pickup), atMidnight(p.eta)]
  const start = Math.min(today, points[0]) - 10 * DAY
  const end = Math.max(...points) + 14 * DAY
  const pct = (t) => ((t - start) / (end - start)) * 100
  const bounds = [start, ...points, end]
  const ordered = points.every((t, i) => i === 0 || t >= points[i - 1])

  return (
    <Panel eyebrow={c.timeline} title={`${fmtDate(p.cnc_start, locale)} → ${fmtDate(p.eta, locale)}`}>
      <div className="relative pt-6">
        <div className="absolute top-0 -translate-x-1/2" style={{ left: `${pct(today)}%` }}>
          <span className="rounded-full bg-navy px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white">{c.today}</span>
        </div>
        <div className="relative h-9 overflow-hidden rounded-xl bg-[#eef1f5]">
          {c.phases.map((name, i) => {
            const left = pct(bounds[i])
            const width = Math.max(0, pct(bounds[i + 1]) - left)
            return <div key={name} title={name} className={`absolute inset-y-0 ${PHASE_COLORS[i]} ${i > 0 ? 'border-l-2 border-white' : ''}`} style={{ left: `${left}%`, width: `${width}%` }} />
          })}
          <div className="absolute inset-y-0 w-0.5 bg-navy-900/60" style={{ left: `${pct(today)}%` }} />
        </div>
      </div>

      <ul className="mt-4 grid gap-x-5 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
        {c.phases.map((name, i) => (
          <li key={name} className="flex items-center gap-2 text-[11px] text-muted">
            <span className={`h-2.5 w-2.5 flex-none rounded-sm ${PHASE_COLORS[i]}`} />
            <span className="font-bold text-navy">{name}</span>
            <span className="text-muted-2">{['01–03', '04–05', '06', '', '07'][i]}</span>
          </li>
        ))}
      </ul>

      {!ordered && (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-amber-300/70 bg-amber-50 px-3.5 py-2.5 text-[12px] font-semibold text-amber-800">
          <Icon name="flag" className="mt-0.5 h-3.5 w-3.5 flex-none" />{c.dateOrder}
        </p>
      )}

      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <DateCard field="cnc_start" label={c.fields.cnc_start} />
        <DateCard field="ready_at_plant" label={c.fields.ready_at_plant} />
        <DateCard field="container_pickup" label={c.fields.container_pickup} />
        <DateCard field="eta" label={c.fields.eta} />
      </div>
    </Panel>
  )
}

function PhotoTiles({ count }) {
  const { c } = useHub()
  if (!count) return <p className="text-[11px] text-muted-2">{c.containers.photos}: 0</p>
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {Array.from({ length: Math.min(count, 6) }).map((_, i) => (
        <span key={i} className="grid h-9 w-9 place-items-center rounded-lg bg-navy-soft text-navy"><Icon name="camera" className="h-4 w-4" /></span>
      ))}
      <span className="ml-1 text-[11px] font-bold text-muted">{count}</span>
    </div>
  )
}

function Containers() {
  const { project: p, c, setContainerStatus, setContainerPacking, addContainer } = useHub()
  return (
    <Panel eyebrow={c.containers.title} right={<button type="button" onClick={addContainer} className="btn-outline-dark !px-3 !py-1.5 text-[12px]"><Icon name="plus" className="h-3.5 w-3.5" />{c.containers.add}</button>}>
      {p.containers.length === 0 ? (
        <p className="text-[12px] text-muted">{c.containers.empty}</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {p.containers.map((ct, i) => (
            <div key={ct.no} className="rounded-xl border border-line bg-surface-soft p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="icon-tile !h-9 !w-9"><Icon name="box" className="h-4 w-4" /></span>
                  <div>
                    <p className="text-[13px] font-extrabold text-navy">{ct.no}</p>
                    <p className="text-[10px] text-muted-2">#{i + 1}</p>
                  </div>
                </div>
              </div>
              <div className="mt-3">
                <p className="eyebrow">{c.containers.packing}</p>
                <Editable value={ct.packing} onSave={(v) => setContainerPacking(i, v)} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {Object.keys(c.containers.status).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setContainerStatus(i, s)}
                    className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.06em] transition-colors ${ct.status === s ? 'bg-navy text-white' : 'bg-white text-muted hover:text-navy'}`}
                  >
                    {c.containers.status[s]}
                  </button>
                ))}
              </div>
              <div className="mt-3"><PhotoTiles count={ct.photos} /></div>
            </div>
          ))}
        </div>
      )}
    </Panel>
  )
}

function Messages({ onlyClient = false }) {
  const { project: p, c } = useHub()
  const threads = onlyClient ? p.threads.filter((t) => t.channel === 'mail') : p.threads
  return (
    <Panel eyebrow={c.messages} className="!p-4">
      <ul className="grid gap-2">
        {threads.map((t) => (
          <li key={t.id} className="rounded-xl border border-line bg-surface-soft px-3 py-2.5">
            <div className="flex items-start gap-2.5">
              <Icon name={t.channel === 'mail' ? 'mail' : 'message'} className="mt-0.5 h-4 w-4 flex-none text-navy" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12px] font-bold text-navy">{t.subject}</p>
                <p className="mt-0.5 line-clamp-2 text-[11px] text-muted">{t.from}: {t.last}</p>
                {t.waitingDays > 0 && <p className="mt-1.5"><Tag tone="warn"><Icon name="clock" className="h-2.5 w-2.5" />{c.waiting(t.waitingDays)}</Tag></p>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

function ClientView() {
  const { project: p, c, locale } = useHub()
  const cur = currentStage(p)
  const done = STAGE_CODES.filter((k) => p.stages[k].status === 'done').length
  const note = p.stages[cur].client
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid min-w-0 content-start gap-5">
        <div className="flex items-start gap-3 rounded-xl border border-navy/15 bg-navy-soft px-4 py-3">
          <Icon name="eye" className="mt-0.5 h-4 w-4 flex-none text-navy" />
          <p className="text-[13px] font-extrabold text-navy">{c.clientBanner(p.client)}</p>
        </div>

        <Panel eyebrow={p.offer} title={p.name}>
          <p className="text-[12px] text-muted">{c.progress}: <strong className="text-navy">{done} / 7 · {stageName(c, cur)}</strong></p>
          <ProgressBar value={done} total={7} className="mt-2" />
          {note && <p className="mt-4 rounded-xl bg-surface-soft px-4 py-3 text-[13px] leading-relaxed text-navy-700">{note}</p>}
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {['ready_at_plant', 'container_pickup', 'eta'].map((f) => (
              <div key={f} className="rounded-xl border border-line bg-surface-soft p-3.5">
                <p className="eyebrow">{c.fields[f]}</p>
                <p className="mt-1.5 text-[14px] font-extrabold text-navy">{fmtDate(p[f], locale)}</p>
              </div>
            ))}
          </div>
        </Panel>

        <Panel eyebrow={c.containers.title}>
          <div className="grid gap-3 md:grid-cols-2">
            {p.containers.map((ct) => {
              const released = ct.status === 'ready' || ct.status === 'picked'
              return (
                <div key={ct.no} className="rounded-xl border border-line bg-surface-soft p-4">
                  <p className="text-[13px] font-extrabold text-navy">{ct.no}</p>
                  <p className="mt-1"><span className={released ? 'pill-ok' : 'pill'}>{c.containers.status[ct.status]}</span></p>
                  <div className="mt-3">{released ? <PhotoTiles count={ct.photos} /> : <p className="text-[11px] text-muted-2">-</p>}</div>
                </div>
              )
            })}
          </div>
        </Panel>

        <Panel eyebrow={c.documents}>
          <p className="inline-flex items-center gap-2 text-[13px] font-semibold text-navy"><Icon name="file" className="h-4 w-4" />SD-set-rev-B.pdf <Tag>{c.docReleased}</Tag></p>
        </Panel>
      </div>

      <aside className="grid content-start gap-5">
        <Messages onlyClient />
        <Panel eyebrow={c.hidden} className="!p-4">
          <ul className="grid gap-2">
            {c.hiddenItems.map((h) => (
              <li key={h} className="flex items-center gap-2.5 text-[12px] font-semibold text-muted"><Icon name="lock" className="h-3.5 w-3.5 text-muted-2" />{h}</li>
            ))}
          </ul>
        </Panel>
      </aside>
    </div>
  )
}

// Proposal C: dates and containers first, with a one-click preview of the client's extranet view.
export default function ProposalC() {
  const { project: p, c } = useHub()
  const [view, setView] = useState('team')

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="eyebrow">{p.offer} · {p.client}</p>
          <h2 className="mt-1 truncate text-[20px] font-extrabold tracking-[-0.03em] text-navy">{p.name}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <SavedIndicator />
          <Tabs value={view} onChange={setView} items={[{ key: 'team', label: c.team }, { key: 'client', label: c.clientView }]} />
        </div>
      </div>

      {view === 'client' ? (
        <ClientView />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
          <div className="grid min-w-0 content-start gap-5">
            <Timeline />
            <Containers />
          </div>
          <aside className="grid content-start gap-5">
            <AttentionList />
            <Messages />
            <EventFeed limit={6} />
          </aside>
        </div>
      )}
    </div>
  )
}
