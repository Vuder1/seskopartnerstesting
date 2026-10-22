import { createContext, useContext, useMemo, useReducer } from 'react'
import { useLocale } from '../context/LocaleContext.jsx'
import { COPY, STAGE_CODES } from './copy.js'

// Sample "Hub" project shared by all three proposals. Editing anything appends
// an event (who / when / which field / who it affects), like the Hub's
// ChangeLog. Dates are relative to today so the demo never looks stale.

const dayMs = 864e5
const iso = (d) => d.toISOString().slice(0, 10)
const plusDays = (n) => iso(new Date(Date.now() + n * dayMs))

// Which part of the business a field change affects (Sales / Production / Both / Neutral).
export const FIELD_IMPACT = {
  offer: 'sales', value: 'sales', po: 'sales', name: 'neutral', client: 'neutral', owner: 'neutral',
  m2: 'both', system: 'both', glass: 'both', ral: 'both',
  queue: 'production', cnc_start: 'production', ready_at_plant: 'both', container_pickup: 'both', eta: 'both',
}

const seedProject = () => ({
  offer: 'OF-2026-0142',
  name: 'Northgate Business Park - curtain wall',
  client: 'Demo Glazing Co.',
  owner: 'Marek Kowalski',
  value: 384200,
  po: 'PO-88317',
  m2: 420,
  system: 'Reynaers CW 50 + MasterLine 8',
  glass: '44.2 / 16 argon / 33.1 low-E',
  ral: 'RAL 7016',
  queue: 3,
  cnc_start: plusDays(14),
  ready_at_plant: plusDays(52),
  container_pickup: plusDays(56),
  eta: plusDays(98),
  stages: {
    '01': { status: 'done', client: '', internal: 'Quote accepted after two revisions.' },
    '02': { status: 'done', client: 'Assumptions confirmed with the client on the kickoff call.', internal: '' },
    '03': { status: 'done', client: '', internal: 'Rev B released. Client asked about RAL on the sliding units.' },
    '04': { status: 'in_progress', client: 'Material order placed, CNC scheduled.', internal: 'Glass lead time is the risk - check weekly.' },
    '05': { status: 'pending', client: '', internal: '' },
    '06': { status: 'pending', client: '', internal: '' },
    '07': { status: 'pending', client: '', internal: '' },
  },
  kickoff: { locked: true, by: 'Marek Kowalski', checks: { dimensions: true, mark: true, handing: true, quantity: true, system: true, finish: true } },
  sd: { releasedBy: 'Marek Kowalski (engineering)', approvedBy: null, exception: null },
  fab: { bom: true, programs: false },
  qa: { done: 0, total: 48 },
  containers: [
    { no: 'MSKU 774213-0', packing: 'Crates, vertical', status: 'planned', photos: 0 },
    { no: 'TCLU 508811-7', packing: 'Crates, vertical', status: 'planned', photos: 0 },
  ],
  threads: [
    { id: 1, channel: 'mail', subject: 'RE: Shop drawings rev B', from: 'Tom Rivera (client)', last: 'Could you confirm RAL 7016 for the sliding units?', waitingDays: 3 },
    { id: 2, channel: 'whatsapp', subject: 'Packing photos - container 1', from: 'Plant', last: '12 photos added to container 1.', waitingDays: 0 },
  ],
})

const mk = (n, minutes, extra) => ({ id: n, ts: Date.now() - minutes * 60000, author: 'Marek Kowalski', ack: true, ...extra })
const seedEvents = () => [
  mk(-1, 60 * 24 * 2, { kind: 'stage', code: '04', from: 'pending', to: 'in_progress', impact: 'both', attention: false }),
  mk(-2, 60 * 24 * 6, { kind: 'gate', key: 'sd_released', impact: 'both', attention: false, text: 'sd_released' }),
  mk(-3, 60 * 24 * 12, { kind: 'field', key: 'ral', from: 'RAL 9007', to: 'RAL 7016', impact: 'both', attention: false, author: 'Anna Admin' }),
  mk(-4, 60 * 24 * 14, { kind: 'field', key: 'cnc_start', from: plusDays(7), to: plusDays(14), impact: 'production', attention: false }),
  mk(-5, 60 * 24 * 20, { kind: 'gate', key: 'kickoff_locked', impact: 'both', attention: false }),
]

export const currentStage = (project) => STAGE_CODES.find((c) => project.stages[c].status !== 'done') || '07'
export const cutAllowed = (project) =>
  project.kickoff.locked && !!project.sd.releasedBy && (!!project.sd.approvedBy || !!project.sd.exception)
export const kickoffChecksDone = (project) => Object.values(project.kickoff.checks).filter(Boolean).length
export const daysUntil = (isoDate) => Math.round((new Date(isoDate + 'T00:00:00') - new Date(new Date().toDateString())) / dayMs)

function reducer(state, a) {
  const { project } = state
  const push = (events, projectNext, ev) => ({
    project: projectNext,
    events: [{ id: state.seq + 1, ts: a.ts, author: 'You (demo)', ack: false, ...ev }, ...events],
    seq: state.seq + 1,
    savedAt: a.ts,
  })
  switch (a.type) {
    case 'field': {
      if (project[a.key] === a.value) return state
      const impact = FIELD_IMPACT[a.key] || 'neutral'
      return push(state.events, { ...project, [a.key]: a.value }, { kind: 'field', key: a.key, from: project[a.key], to: a.value, impact, attention: impact === 'both' })
    }
    case 'stageStatus': {
      const cur = project.stages[a.code]
      if (cur.status === a.status) return state
      return push(state.events, { ...project, stages: { ...project.stages, [a.code]: { ...cur, status: a.status } } }, { kind: 'stage', code: a.code, from: cur.status, to: a.status, impact: 'both', attention: false })
    }
    case 'stageNote': {
      const cur = project.stages[a.code]
      if (cur[a.noteKind] === a.text) return state
      return push(state.events, { ...project, stages: { ...project.stages, [a.code]: { ...cur, [a.noteKind]: a.text } } }, { kind: 'note', code: a.code, noteKind: a.noteKind, impact: 'neutral', attention: false })
    }
    case 'kickoffCheck': {
      const on = !project.kickoff.checks[a.key]
      return push(state.events, { ...project, kickoff: { ...project.kickoff, checks: { ...project.kickoff.checks, [a.key]: on } } }, { kind: 'check', key: a.key, on, impact: 'both', attention: false })
    }
    case 'lockKickoff':
      return push(state.events, { ...project, kickoff: { ...project.kickoff, locked: true, by: 'You (demo)' } }, { kind: 'gate', key: 'kickoff_locked', impact: 'both', attention: true })
    case 'approveSD':
      return push(state.events, { ...project, sd: { ...project.sd, approvedBy: 'Tom Rivera (client)' } }, { kind: 'gate', key: 'sd_approved', impact: 'both', attention: true })
    case 'exceptionSD':
      return push(state.events, { ...project, sd: { ...project.sd, exception: 'Anna Admin (owner)' } }, { kind: 'gate', key: 'sd_exception', impact: 'both', attention: true })
    case 'fab': {
      const on = !project.fab[a.key]
      return push(state.events, { ...project, fab: { ...project.fab, [a.key]: on } }, { kind: 'fab', key: a.key, on, impact: 'production', attention: false })
    }
    case 'qa': {
      const done = Math.max(0, Math.min(project.qa.total, project.qa.done + a.delta))
      if (done === project.qa.done) return state
      return push(state.events, { ...project, qa: { ...project.qa, done } }, { kind: 'qa', n: done, impact: 'production', attention: false })
    }
    case 'containerStatus': {
      const containers = project.containers.map((c, i) => (i === a.i ? { ...c, status: a.status, photos: a.status === 'ready' || a.status === 'picked' ? Math.max(c.photos, 6) : c.photos } : c))
      return push(state.events, { ...project, containers }, { kind: 'container', no: project.containers[a.i].no, to: a.status, impact: 'both', attention: false })
    }
    case 'containerPacking': {
      const containers = project.containers.map((c, i) => (i === a.i ? { ...c, packing: a.value } : c))
      return { ...state, project: { ...project, containers }, savedAt: a.ts }
    }
    case 'addContainer':
      return push(state.events, { ...project, containers: [...project.containers, { no: `NEW-${project.containers.length + 1}`, packing: 'Crates, vertical', status: 'planned', photos: 0 }] }, { kind: 'containerAdded', impact: 'production', attention: false })
    case 'ack':
      return { ...state, events: state.events.map((e) => (e.id === a.id ? { ...e, ack: true } : e)) }
    default:
      return state
  }
}

const Ctx = createContext(null)

export function HubProvider({ children }) {
  const { locale } = useLocale()
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ project: seedProject(), events: seedEvents(), seq: 0, savedAt: null }))
  const c = COPY[locale] || COPY.en

  const api = useMemo(() => {
    const d = (action) => dispatch({ ...action, ts: Date.now() })
    return {
      setField: (key, value) => d({ type: 'field', key, value }),
      setStageStatus: (code, status) => d({ type: 'stageStatus', code, status }),
      setStageNote: (code, noteKind, text) => d({ type: 'stageNote', code, noteKind, text }),
      toggleKickoffCheck: (key) => d({ type: 'kickoffCheck', key }),
      lockKickoff: () => d({ type: 'lockKickoff' }),
      approveSD: () => d({ type: 'approveSD' }),
      exceptionSD: () => d({ type: 'exceptionSD' }),
      toggleFab: (key) => d({ type: 'fab', key }),
      bumpQA: (delta) => d({ type: 'qa', delta }),
      setContainerStatus: (i, status) => d({ type: 'containerStatus', i, status }),
      setContainerPacking: (i, value) => d({ type: 'containerPacking', i, value }),
      addContainer: () => d({ type: 'addContainer' }),
      ack: (id) => dispatch({ type: 'ack', id }),
    }
  }, [])

  const value = useMemo(() => ({ ...state, ...api, c, locale }), [state, api, c, locale])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useHub() {
  return useContext(Ctx)
}
