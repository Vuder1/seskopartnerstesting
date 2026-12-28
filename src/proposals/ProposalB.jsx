import { useContext, useState } from 'react'
import Icon from '../components/Icon.jsx'
import { ProgressBar } from '../components/ui.jsx'
import {
  AttentionList, Checkbox, DateCard, Editable, EventFeed, GateBanner, NoteBox, Panel, ReadOnlyCtx, RoadmapBar, RoleSwitch, SavedIndicator, StatusSwitch, Tag,
  cutAllowed, currentStage, daysUntil, fmtDate, fmtMoney, kickoffChecksDone, stageName,
} from './parts.jsx'
import { TileGrid } from './tiles.jsx'
import { STAGE_CODES } from './copy.js'
import { LEVELS, STAFF_ROLES, useHub } from './hubStore.jsx'

function Row({ label, children, internal }) {
  const { c } = useHub()
  return (
    <div className="grid items-center gap-1 border-b border-line py-2.5 last:border-b-0 sm:grid-cols-[170px_minmax(0,1fr)] sm:gap-4">
      <p className="flex items-center gap-2 text-[12px] font-semibold text-muted">
        {label}
        {internal && <Tag tone="warn"><Icon name="lock" className="h-2.5 w-2.5" />{c.internal}</Tag>}
      </p>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function Notes({ code }) {
  const { project, c, role, setStageNote } = useHub()
  const ro = useContext(ReadOnlyCtx)
  const st = project.stages[code]
  // Production does not talk to the client directly, so it cannot write client-visible notes.
  return (
    <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-2">
      <ReadOnlyCtx.Provider value={ro || role === 'production'}>
        <NoteBox label={c.notes} tag={c.client_visible} tagTone="ok" rows={3} value={st.client} placeholder={c.notePlaceholder} onSave={(t) => setStageNote(code, 'client', t)} />
      </ReadOnlyCtx.Provider>
      <NoteBox label={c.notes} tag={c.internal} tagTone="warn" rows={3} value={st.internal} placeholder={c.notePlaceholder} onSave={(t) => setStageNote(code, 'internal', t)} />
    </div>
  )
}

function StageBody({ code }) {
  const { project: p, c, locale, role, setField, toggleKickoffCheck, lockKickoff, toggleFab, bumpQA, setContainerStatus, setContainerPacking, addContainer, approveSD } = useHub()
  const ro = useContext(ReadOnlyCtx)
  const checksDone = kickoffChecksDone(p)

  switch (code) {
    case '01':
      return (
        <>
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-navy/15 bg-navy-soft px-4 py-3">
            <Icon name="activity" className="mt-0.5 h-4 w-4 flex-none text-navy" />
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-extrabold text-navy">{c.agentDraft.title}</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-navy-700">{c.agentDraft.text}</p>
            </div>
            {!ro && <button type="button" className="btn-outline-dark !px-3 !py-1.5 text-[12px]">{c.agentDraft.open}</button>}
          </div>
          <Row label={c.fields.offer}><Editable value={p.offer} onSave={(v) => setField('offer', v)} /></Row>
          <Row label={c.fields.client}><Editable value={p.client} onSave={(v) => setField('client', v)} /></Row>
          <Row label={c.fields.value} internal><Editable type="number" value={p.value} display={fmtMoney(p.value, locale)} onSave={(v) => setField('value', v)} /></Row>
          <Row label={c.fields.po} internal><Editable value={p.po} onSave={(v) => setField('po', v)} /></Row>
        </>
      )
    case '02':
      return (
        <>
          <p className="mb-3 text-[12px] text-muted">{c.kickoff.hint}</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {Object.keys(p.kickoff.checks).map((k) => (
              <Checkbox key={k} label={c.kickoff.checks[k]} checked={p.kickoff.checks[k]} disabled={p.kickoff.locked} onChange={() => toggleKickoffCheck(k)} />
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {p.kickoff.locked ? (
              <Tag tone="ok"><Icon name="lock" className="h-2.5 w-2.5" />{c.kickoff.locked} · {p.kickoff.by}</Tag>
            ) : !ro && (
              <button type="button" disabled={checksDone < 6} onClick={lockKickoff} className="btn-primary !px-4 !py-2 disabled:cursor-not-allowed disabled:opacity-40">
                <Icon name="lock" className="h-4 w-4" />{c.kickoff.lock}
              </button>
            )}
            <span className="text-[12px] text-muted">{checksDone} / 6</span>
          </div>
          <div className="mt-4">
            <Row label={c.fields.m2}><Editable type="number" value={p.m2} display={`${p.m2} m²`} disabled={p.kickoff.locked} onSave={(v) => setField('m2', v)} /></Row>
            <Row label={c.fields.system}><Editable value={p.system} disabled={p.kickoff.locked} onSave={(v) => setField('system', v)} /></Row>
            <Row label={c.fields.glass}><Editable value={p.glass} disabled={p.kickoff.locked} onSave={(v) => setField('glass', v)} /></Row>
            <Row label={c.fields.ral}><Editable value={p.ral} disabled={p.kickoff.locked} onSave={(v) => setField('ral', v)} /></Row>
          </div>
          {p.kickoff.locked && <p className="mt-2 text-[11px] text-muted-2">{c.kickoff.lockedHint}</p>}
        </>
      )
    case '03':
      return (
        <>
          <Row label={c.gate.releasedBy}><span className="text-[13px] font-bold text-navy">{p.sd.releasedBy || '-'}</span></Row>
          <Row label={c.gate.approvedBy}>
            {p.sd.approvedBy || p.sd.exception ? (
              <Tag tone="ok"><Icon name="check" className="h-2.5 w-2.5" stroke={3} />{p.sd.approvedBy || `${c.gate.exceptionBy} ${p.sd.exception}`}</Tag>
            ) : (
              <span className="inline-flex flex-wrap items-center gap-3">
                <Tag tone="warn">{c.gate.waitingClient}</Tag>
                {!ro && p.sd.releasedBy && <button type="button" onClick={approveSD} className="text-[12px] font-extrabold text-navy hover:text-accent-600">{c.gate.approve}</button>}
              </span>
            )}
          </Row>
          <Row label={c.documents}>
            <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-navy"><Icon name="file" className="h-4 w-4" />SD-set-rev-B.pdf <Tag>{c.docReleased}</Tag></span>
          </Row>
        </>
      )
    case '04':
      return (
        <>
          <div className="mb-4"><GateBanner withActions={!ro} /></div>
          <Row label={c.fields.cnc_start}>
            <span className="inline-flex flex-wrap items-center gap-3">
              <Editable type="date" value={p.cnc_start} display={fmtDate(p.cnc_start, locale)} onSave={(v) => setField('cnc_start', v)} />
              <span className="text-[11px] text-muted-2">{c.inDays(daysUntil(p.cnc_start))}</span>
            </span>
          </Row>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {/* The BOM is the window drawer's job; CNC programs are production's. */}
            <ReadOnlyCtx.Provider value={!(role === 'owner' || role === 'salesEng')}>
              <Checkbox label={c.fab.bom} checked={p.fab.bom} onChange={() => toggleFab('bom')} />
            </ReadOnlyCtx.Provider>
            <ReadOnlyCtx.Provider value={!(role === 'owner' || role === 'production')}>
              <Checkbox label={c.fab.programs} checked={p.fab.programs} onChange={() => toggleFab('programs')} />
            </ReadOnlyCtx.Provider>
          </div>
        </>
      )
    case '05':
      return (
        <div>
          <p className="text-[12px] font-semibold text-muted">{c.qa.signed}</p>
          <div className="mt-2 flex items-center gap-4">
            {!ro && <button type="button" onClick={() => bumpQA(-1)} className="grid h-9 w-9 place-items-center rounded-[10px] border border-line bg-white text-lg font-bold text-navy hover:bg-navy-soft">−</button>}
            <span className="text-[28px] font-extrabold leading-none tracking-[-0.04em] text-navy">{p.qa.done}<span className="text-[15px] font-bold text-muted-2"> {c.qa.of} {p.qa.total}</span></span>
            {!ro && <button type="button" onClick={() => bumpQA(1)} className="grid h-9 w-9 place-items-center rounded-[10px] border border-line bg-white text-lg font-bold text-navy hover:bg-navy-soft">+</button>}
          </div>
          <ProgressBar value={p.qa.done} total={p.qa.total} className="mt-3 max-w-md" />
        </div>
      )
    case '06':
      return (
        <>
          <div className="mb-3 grid gap-3 sm:grid-cols-2">
            <DateCard field="ready_at_plant" label={c.fields.ready_at_plant} />
            <DateCard field="container_pickup" label={c.fields.container_pickup} />
          </div>
          {p.containers.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-line">
              <table className="w-full min-w-[480px] text-left text-[12px]">
                <thead className="bg-surface-soft text-muted-2">
                  <tr><th className="px-3 py-2 font-bold">{c.containers.no}</th><th className="px-3 py-2 font-bold">{c.containers.packing}</th><th className="px-3 py-2 font-bold">Status</th></tr>
                </thead>
                <tbody className="divide-y divide-line bg-white">
                  {p.containers.map((ct, i) => (
                    <tr key={ct.no}>
                      <td className="px-3 py-2 font-bold text-navy">{ct.no}</td>
                      <td className="px-3 py-1"><Editable value={ct.packing} onSave={(v) => setContainerPacking(i, v)} /></td>
                      <td className="px-3 py-2">
                        <select value={ct.status} disabled={ro} onChange={(e) => setContainerStatus(i, e.target.value)} className="h-8 rounded-lg border border-line bg-white px-2 text-[12px] font-semibold text-navy disabled:bg-surface-soft">
                          {Object.keys(c.containers.status).map((s) => <option key={s} value={s}>{c.containers.status[s]}</option>)}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[12px] text-muted">{c.containers.empty}</p>
          )}
          {!ro && <button type="button" onClick={addContainer} className="btn-outline-dark mt-3 !px-3.5 !py-2"><Icon name="plus" className="h-4 w-4" />{c.containers.add}</button>}
        </>
      )
    default:
      return <p className="text-[13px] text-muted">{c.aftercare}</p>
  }
}

function summaryFor(code, p, c, locale) {
  switch (code) {
    case '01': return `${p.offer} · ${fmtMoney(p.value, locale)}`
    case '02': return p.kickoff.locked ? `${c.gate.kickoff} · ${p.kickoff.by}` : `${kickoffChecksDone(p)} / 6`
    case '03': return p.sd.approvedBy ? `${c.gate.approvedBy}: ${p.sd.approvedBy}` : p.sd.exception ? `${c.gate.exceptionBy} ${p.sd.exception}` : c.gate.waitingClient
    case '04': return cutAllowed(p) ? `${c.gate.cut} · ${c.fields.cnc_start}: ${fmtDate(p.cnc_start, locale)}` : c.gate.blockedTitle
    case '05': return `${p.qa.done} ${c.qa.of} ${p.qa.total}`
    case '06': return `${p.containers.length} · ${fmtDate(p.container_pickup, locale)}`
    default: return ''
  }
}

function NextAction() {
  const { project: p, c, approveSD, stageLevel } = useHub()
  const done = STAGE_CODES.every((code) => p.stages[code].status === 'done')
  if (done) return null
  let code
  let body
  if (!p.kickoff.locked) {
    code = '02'
    body = <p className="text-[13px] font-semibold text-navy-900">{c.nextLines.lock(kickoffChecksDone(p))}</p>
  } else if (!cutAllowed(p)) {
    code = '03'
    body = (
      <>
        <p className="text-[13px] font-semibold text-navy-900">{c.nextLines.approve}</p>
        {stageLevel('03') === 'edit' && p.sd.releasedBy && <button type="button" onClick={approveSD} className="btn-primary mt-3 !px-3.5 !py-2 !shadow-none">{c.gate.approve}</button>}
      </>
    )
  } else {
    if (p.stages['04'].status === 'done') return null
    code = '04'
    body = <p className="text-[13px] font-semibold text-navy-900">{c.nextLines.cnc(Math.max(0, daysUntil(p.cnc_start)))}</p>
  }
  if (stageLevel(code) === 'none') return null
  return (
    <Panel eyebrow={c.next} className="!p-4 border-accent-500/30">
      {body}
    </Panel>
  )
}

const CELL_TONE = { none: 'bg-[#eef1f5] text-muted-2', view: 'bg-navy-soft text-navy', edit: 'bg-ok-soft text-ok' }

function StagePermissions() {
  const { c, stageAccess, setStageAccess } = useHub()
  const cycle = (l) => LEVELS[(LEVELS.indexOf(l) + 1) % LEVELS.length]
  return (
    <Panel eyebrow={c.perms.button} title={c.perms.title} className="mb-4">
      <p className="-mt-2 mb-3 text-[12px] text-muted">{c.perms.hint}</p>
      <div className="overflow-x-auto rounded-xl border border-line">
        <table className="w-full min-w-[640px] text-left text-[11px]">
          <thead className="bg-surface-soft text-muted-2">
            <tr>
              <th className="px-3 py-2 font-bold">{c.perms.role}</th>
              {STAGE_CODES.map((code) => (
                <th key={code} className="px-1.5 py-2 text-center font-bold" title={stageName(c, code)}>
                  <span className="block text-navy">{code}</span>
                  <span className="block truncate font-semibold">{stageName(c, code)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-line bg-white">
            {STAFF_ROLES.map((r) => (
              <tr key={r}>
                <td className="whitespace-nowrap px-3 py-2 text-[12px] font-bold text-navy">{c.roles[r]}</td>
                {STAGE_CODES.map((code) => {
                  const l = stageAccess[r][code]
                  return (
                    <td key={code} className="px-1 py-1.5 text-center">
                      <button type="button" onClick={() => setStageAccess(r, code, cycle(l))} className={`h-7 w-full min-w-[64px] rounded-md text-[10px] font-extrabold uppercase tracking-[0.06em] transition-opacity hover:opacity-80 ${CELL_TONE[l]}`}>
                        {c.access[l]}
                      </button>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px] text-muted-2">{c.tiles.ownerAlways}</p>
    </Panel>
  )
}

// Proposal B (chosen): a guided workbench - key facts and dates as tiles,
// then one accordion section per stage, filtered by the viewer's job role.
// Keyed by role + project so the open section resets when either changes.
export default function ProposalB() {
  const { role, projectId } = useHub()
  return <Workbench key={`${role}-${projectId}`} />
}

function Workbench() {
  const { project: p, c, locale, role, stageLevel, setStageStatus, setField } = useHub()
  const visible = STAGE_CODES.filter((code) => stageLevel(code) !== 'none')
  const cur = currentStage(p)
  const [open, setOpen] = useState(visible.includes(cur) ? cur : visible[0] || null)
  const [perms, setPerms] = useState(false)
  const owner = role === 'owner'
  const canEditHeader = stageLevel('01') === 'edit'

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <RoleSwitch />
          <div className="flex flex-wrap items-center gap-3">
            {owner && (
              <button type="button" onClick={() => setPerms((v) => !v)} aria-expanded={perms} className={`${perms ? 'btn-primary !shadow-none' : 'btn-outline-dark'} !px-3.5 !py-2 !text-[12px]`}>
                <Icon name="shield" className="h-4 w-4" />{c.perms.button}
              </button>
            )}
            <SavedIndicator />
          </div>
        </div>

        {!owner && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-navy/15 bg-navy-soft px-4 py-2.5 text-[12px] font-semibold text-navy">
            <Icon name="eye" className="mt-0.5 h-4 w-4 flex-none" />{c.roleHint(c.roles[role])}
          </div>
        )}

        {owner && perms && <StagePermissions />}

        <section className="panel mb-4 p-5">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,300px)] lg:items-center">
            <div className="min-w-0">
              <p className="eyebrow">{p.offer}</p>
              <div className="mt-1"><Editable big wrap value={p.name} disabled={!canEditHeader} onSave={(v) => setField('name', v)} /></div>
              <div className="mt-0.5 flex items-center gap-1.5 text-muted">
                <Icon name="building" className="h-3.5 w-3.5 flex-none" />
                <Editable value={p.client} disabled={!canEditHeader} onSave={(v) => setField('client', v)} className="!text-[12px] !font-semibold !text-muted" />
              </div>
            </div>
            <RoadmapBar project={p} c={c} />
          </div>
        </section>

        <div className="mb-4 grid gap-4">
          <TileGrid group="facts" title={c.keyFacts} />
          <TileGrid group="dates" title={c.dates} />
        </div>

        {visible.length === 0 ? (
          <Panel><p className="text-[13px] text-muted">{c.noStages}</p></Panel>
        ) : (
          <ol className="grid gap-2.5">
            {visible.map((code) => {
              const st = p.stages[code].status
              const isOpen = open === code
              const ro = stageLevel(code) === 'view'
              const gateFlag = (code === '02' && p.kickoff.locked) || (code === '04' && cutAllowed(p))
              return (
                <li key={code} className={`panel overflow-hidden ${isOpen ? 'ring-2 ring-navy/10' : ''}`}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : code)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left">
                    <span className={`grid h-8 w-8 flex-none place-items-center rounded-full border-2 text-[11px] font-extrabold ${
                      st === 'done' ? 'border-navy bg-navy text-white' : st === 'in_progress' ? 'border-accent-500 bg-white text-accent-600 ring-4 ring-accent-500/15' : 'border-line bg-white text-muted-2'
                    }`}>
                      {st === 'done' ? <Icon name="check" className="h-3.5 w-3.5" stroke={3} /> : code}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[14px] font-extrabold tracking-[-0.02em] text-navy">{stageName(c, code)}</p>
                      <p className="mt-0.5 truncate text-[11px] text-muted-2">{summaryFor(code, p, c, locale)}</p>
                    </div>
                    {ro && <Tag><Icon name="eye" className="h-2.5 w-2.5" />{c.viewOnly}</Tag>}
                    {gateFlag && <Icon name="lock" className="h-4 w-4 flex-none text-ok" />}
                    {code === '04' && !cutAllowed(p) && st !== 'done' && <Tag tone="warn"><Icon name="lock" className="h-2.5 w-2.5" />{c.gate.blockedTitle}</Tag>}
                    <span className="hidden sm:block"><span className={st === 'done' ? 'pill-ok' : st === 'in_progress' ? 'pill-accent' : 'pill'}>{c.status[st]}</span></span>
                    <Icon name="chevron" className={`h-4 w-4 flex-none text-muted-2 transition-transform ${isOpen ? 'rotate-90' : ''}`} />
                  </button>
                  {isOpen && (
                    <div className="border-t border-line px-4 pb-5 pt-4">
                      <ReadOnlyCtx.Provider value={ro}>
                        <div className="mb-4"><StatusSwitch value={st} disabled={ro} onChange={(s) => setStageStatus(code, s)} /></div>
                        <StageBody code={code} />
                        {code !== '07' && <Notes code={code} />}
                      </ReadOnlyCtx.Provider>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <aside className="grid content-start gap-5 xl:sticky xl:top-6 xl:self-start">
        <NextAction />
        <AttentionList />
        <EventFeed limit={6} />
      </aside>
    </div>
  )
}
