import { createContext, useContext, useMemo, useReducer } from 'react'
import { useLocale } from '../context/LocaleContext.jsx'
import { COPY, STAGE_CODES } from './copy.js'

// Sample "Hub" data for the demo: several projects, job roles and their
// permissions. Editing anything appends an event (who / when / which field /
// who it affects), like the Hub's ChangeLog. Dates are relative to today so
// the demo never looks stale. Nothing is saved to a server.

const dayMs = 864e5
const iso = (d) => d.toISOString().slice(0, 10)
const plusDays = (n) => iso(new Date(Date.now() + n * dayMs))

// Sales and Engineering are one role (the window drawer is also the trader).
// There is no Finance role.
export const ROLES = ['owner', 'salesEng', 'production', 'logistics']
export const STAFF_ROLES = ROLES.filter((r) => r !== 'owner')
export const LEVELS = ['none', 'view', 'edit']

// Which part of the business a field change affects (Sales / Production / Both / Neutral).
export const FIELD_IMPACT = {
  offer: 'sales', value: 'sales', po: 'sales', name: 'neutral', client: 'neutral', owner: 'neutral',
  m2: 'both', system: 'both', glass: 'both', ral: 'both',
  queue: 'production', cnc_start: 'production', ready_at_plant: 'both', container_pickup: 'both', eta: 'both',
}
// Fields frozen once the Kickoff is locked.
export const KICKOFF_FIELDS = ['m2', 'system', 'glass', 'ral']

// Default stage access per job role (handoff, section 2). The owner always
// sees and edits everything.
// - Sales + Engineering owns RFQ -> Shop drawings, never starts the cut.
// - Production runs File-to-fab and Assembly & QA; does not change the released set.
// - Logistics runs Packing & freight and aftercare shipments; never sees CNC programs.
const seedStageAccess = () => ({
  salesEng: { '01': 'edit', '02': 'edit', '03': 'edit', '04': 'view', '05': 'view', '06': 'view', '07': 'edit' },
  production: { '01': 'none', '02': 'view', '03': 'view', '04': 'edit', '05': 'edit', '06': 'view', '07': 'none' },
  logistics: { '01': 'none', '02': 'none', '03': 'view', '04': 'none', '05': 'view', '06': 'edit', '07': 'edit' },
})

const A = (salesEng, production, logistics) => ({ salesEng, production, logistics })
const mkTile = (id, group, type, spec) => ({
  id, group, type, label: null, labelKey: null, field: null, value: null, total: null, unit: null, pinned: false,
  access: A('view', 'view', 'view'), ...spec,
})

// Tiles are the "key facts / key dates" squares. A tile either points at a
// project field (so the stage sections and the tile stay in sync) or holds
// its own value (a custom tile someone added).
const defaultTiles = () => [
  mkTile('t1', 'facts', 'number', { field: 'm2', unit: 'm²', pinned: true, access: A('edit', 'view', 'view') }),
  mkTile('t2', 'facts', 'text', { field: 'system', pinned: true, access: A('edit', 'view', 'none') }),
  mkTile('t3', 'facts', 'text', { field: 'glass', access: A('edit', 'view', 'none') }),
  mkTile('t4', 'facts', 'text', { field: 'ral', access: A('edit', 'view', 'none') }),
  mkTile('t5', 'facts', 'progress', { field: 'qa', labelKey: 'produced', pinned: true, access: A('view', 'edit', 'view') }),
  mkTile('t6', 'facts', 'money', { field: 'value', access: A('edit', 'none', 'none') }),
  mkTile('t7', 'facts', 'text', { field: 'po', access: A('edit', 'none', 'none') }),
  mkTile('t8', 'dates', 'date', { field: 'cnc_start', pinned: true, access: A('view', 'edit', 'none') }),
  // The two freight dates are always visible; ready-at-plant is confirmed jointly.
  mkTile('t9', 'dates', 'date', { field: 'ready_at_plant', pinned: true, access: A('view', 'edit', 'edit') }),
  mkTile('t10', 'dates', 'date', { field: 'container_pickup', pinned: true, access: A('view', 'view', 'edit') }),
  mkTile('t11', 'dates', 'date', { field: 'eta', pinned: true, access: A('view', 'none', 'edit') }),
]

const STATUS_CHAR = { d: 'done', i: 'in_progress', '-': 'pending' }
const ALL_CHECKS = { dimensions: true, mark: true, handing: true, quantity: true, system: true, finish: true }

function makeProject(o) {
  const stages = Object.fromEntries(STAGE_CODES.map((code, i) => [code, { status: STATUS_CHAR[o.flow[i]], client: '', internal: '' }]))
  const locked = o.flow[1] === 'd'
  const approved = o.flow[2] === 'd'
  return {
    offer: o.offer, name: o.name, client: o.client, owner: o.owner || 'Marek Kowalski',
    value: o.value, po: o.po || '-', m2: o.m2, system: o.system, glass: o.glass, ral: o.ral, queue: o.queue || 5,
    cnc_start: plusDays(o.dates[0]), ready_at_plant: plusDays(o.dates[1]), container_pickup: plusDays(o.dates[2]), eta: plusDays(o.dates[3]),
    stages,
    kickoff: { locked, by: locked ? 'Marek Kowalski' : null, checks: locked ? { ...ALL_CHECKS } : { ...ALL_CHECKS, handing: false, finish: false, quantity: false } },
    sd: { releasedBy: o.flow[2] === '-' ? null : 'Marek Kowalski (engineering)', approvedBy: approved ? 'Client' : null, exception: null },
    fab: { bom: o.flow[3] !== '-', programs: o.flow[3] === 'd' },
    qa: { done: o.qa[0], total: o.qa[1] },
    containers: o.containers || [],
    threads: o.threads || [],
    tiles: [...defaultTiles(), ...(o.extraTiles || [])],
  }
}

const container = (no, status, photos = 0) => ({ no, packing: 'Crates, vertical', status, photos })

function seedProjects() {
  const northgate = makeProject({
    offer: 'OF-2026-0142', name: 'Northgate Business Park - curtain wall', client: 'Demo Glazing Co.',
    value: 384200, po: 'PO-88317', m2: 420, system: 'Reynaers CW 50 + MasterLine 8', glass: '44.2 / 16 argon / 33.1 low-E', ral: 'RAL 7016', queue: 3,
    flow: 'dddi---', dates: [14, 52, 56, 98], qa: [0, 48],
    containers: [container('MSKU 774213-0', 'planned'), container('TCLU 508811-7', 'planned')],
    threads: [
      { id: 1, channel: 'mail', subject: 'RE: Shop drawings rev B', from: 'Tom Rivera (client)', last: 'Could you confirm RAL 7016 for the sliding units?', waitingDays: 3 },
      { id: 2, channel: 'whatsapp', subject: 'Packing photos - container 1', from: 'Plant', last: '12 photos added to container 1.', waitingDays: 0 },
    ],
    extraTiles: [mkTile('t12', 'facts', 'text', { labelKey: 'siteContact', value: 'Tom Rivera, +1 347 555 0134', access: A('view', 'none', 'edit') })],
  })
  // Rev B is released but the client has not approved it yet - cutting is blocked.
  northgate.sd = { releasedBy: 'Marek Kowalski (engineering)', approvedBy: null, exception: null }
  northgate.fab = { bom: true, programs: false }
  northgate.stages['01'].internal = 'Quote accepted after two revisions.'
  northgate.stages['02'].client = 'Assumptions confirmed with the client on the kickoff call.'
  northgate.stages['03'].internal = 'Rev B released. Client asked about RAL on the sliding units.'
  northgate.stages['04'].client = 'Material order placed, CNC scheduled.'
  northgate.stages['04'].internal = 'Glass lead time is the risk - check weekly.'

  return {
    1: northgate,
    2: makeProject({
      offer: 'OF-2026-0157', name: '355 E 86th Street', client: 'Demo Glazing Co.',
      value: 212600, po: 'PO-88402', m2: 260, system: 'Aluprof MB-86 SI', glass: '4 / 16 / 4 / 16 / 4 low-E', ral: 'RAL 9005',
      flow: 'ddi----', dates: [34, 70, 74, 116], qa: [0, 36],
    }),
    3: makeProject({
      offer: 'OF-2026-0109', name: '622 11th Ave', client: 'Hudson Glass & Metal',
      value: 541000, po: 'PO-87990', m2: 690, system: 'Reynaers CS 77 + CW 60', glass: '55.2 / 16 argon / 44.2 low-E', ral: 'RAL 7022',
      flow: 'ddddi--', dates: [-30, 9, 12, 54], qa: [29, 64],
      containers: [container('MSKU 771020-4', 'packing', 4), container('TCLU 503318-2', 'planned'), container('MSKU 771388-9', 'planned')],
    }),
    4: makeProject({
      offer: 'OF-2025-0388', name: '218 Front Street', client: 'Northgate Developers',
      value: 296400, po: 'PO-87511', m2: 330, system: 'Aluprof MB-79N', glass: '4 / 18 argon / 4 / 18 argon / 4', ral: 'RAL 9006',
      flow: 'dddddi-', dates: [-62, -4, 2, 44], qa: [40, 40],
      containers: [container('MSKU 770114-1', 'picked', 14), container('TCLU 502277-0', 'ready', 9)],
    }),
    5: makeProject({
      offer: 'OF-2026-0171', name: 'Residential sliding patio doors', client: 'Jonas Berg',
      value: 38900, m2: 46, system: 'Aluprof MB-77HS', glass: '4 / 18 argon / 4 low-E', ral: 'RAL 7016',
      flow: 'i------', dates: [48, 76, 80, 122], qa: [0, 12],
    }),
    6: makeProject({
      offer: 'OF-2025-0204', name: '10 Quincy', client: 'Demo Glazing Co.',
      value: 128300, po: 'PO-86012', m2: 180, system: 'Reynaers MasterLine 8', glass: '4 / 16 argon / 4 low-E', ral: 'RAL 7016',
      flow: 'ddddddd', dates: [-210, -170, -166, -124], qa: [22, 22],
      containers: [container('MSKU 765501-8', 'picked', 11)],
    }),
  }
}

// ---------- storage / inventory ----------
// Physical stock at the plant. Allocations come from released BOMs; free =
// on hand - allocated. A negative free quantity is a shortage to sort out
// before File-to-fab.
const item = (id, cat, name, unit, loc, batch, onHand, alloc = {}, onOrder = 0, minFree = 0) =>
  ({ id, cat, name, unit, loc, batch, onHand, alloc, onOrder, consumed: 0, minFree })

const seedInventory = () => [
  item('i1', 'profiles', 'Reynaers CW 50 mullion 6.5 m', 'bars', 'A-01-2', 'RY-2611-044', 180, { 1: 120 }, 0, 20),
  item('i2', 'profiles', 'Reynaers MasterLine 8 frame 6.5 m', 'bars', 'A-01-3', 'RY-2610-118', 140, { 1: 60 }, 0, 20),
  item('i3', 'profiles', 'Aluprof MB-86 SI frame 6 m', 'bars', 'A-02-1', 'AP-2611-207', 96, { 2: 110 }, 40, 15),
  item('i4', 'profiles', 'Reynaers CS 77 sash 6.5 m', 'bars', 'A-02-4', 'RY-2609-331', 210, { 3: 150 }, 0, 20),
  item('i5', 'glass', '44.2 / 16 argon / 33.1 low-E', 'panes', 'G-01', 'GL-2612-019', 64, { 1: 96 }, 96, 0),
  item('i6', 'glass', '4 / 16 / 4 / 16 / 4 low-E', 'panes', 'G-02', 'GL-2611-087', 120, { 2: 80 }, 0, 10),
  item('i7', 'glass', '55.2 / 16 argon / 44.2 low-E', 'panes', 'G-03', 'GL-2610-152', 40, { 3: 35 }, 0, 4),
  item('i8', 'hardware', 'Roto NT tilt-turn set', 'sets', 'H-04-1', 'RT-2611-560', 300, { 3: 120, 1: 40 }, 0, 50),
  item('i9', 'hardware', 'Lift-slide HS hardware set', 'sets', 'H-04-3', 'HS-2610-012', 10, { 5: 12 }, 6, 2),
  item('i10', 'hardware', 'EPDM glazing gasket', 'm', 'H-07-2', 'EP-2611-903', 1200, { 1: 640, 3: 380 }, 0, 200),
  item('i11', 'units', '622 11th Ave - finished units', 'units', 'P-01', 'QA-622-0029', 29, { 3: 29 }, 0, 0),
  item('i12', 'units', '218 Front Street - finished units', 'units', 'P-02', 'QA-218-0040', 9, { 4: 9 }, 0, 0),
  item('i13', 'crates', 'ISPM-15 crate, vertical, empty', 'crates', 'C-yard', 'CR-2611', 18, { 3: 8 }, 12, 6),
  item('i14', 'crates', 'Packed crate - 218 Front Street', 'crates', 'C-dock-1', 'CR-218-0009', 9, { 4: 9 }, 0, 0),
]

export const allocated = (it) => Object.values(it.alloc).reduce((a, b) => a + b, 0)
export const freeQty = (it) => it.onHand - allocated(it)
export const stockState = (it) => {
  const free = freeQty(it)
  if (free < 0) return 'short'
  if (it.minFree > 0 && free <= it.minFree) return 'low'
  if (free === 0 && allocated(it) > 0) return 'reserved'
  return 'ok'
}

const mk = (n, minutes, extra) => ({ id: n, ts: Date.now() - minutes * 60000, author: 'Marek Kowalski', ack: true, ...extra })
const seedEvents = () => ({
  1: [
    mk(-1, 60 * 24 * 2, { kind: 'stage', code: '04', from: 'pending', to: 'in_progress', impact: 'both', attention: false }),
    mk(-2, 60 * 24 * 6, { kind: 'gate', key: 'sd_released', impact: 'both', attention: false }),
    mk(-3, 60 * 24 * 12, { kind: 'field', key: 'ral', from: 'RAL 9007', to: 'RAL 7016', impact: 'both', attention: false, author: 'Anna Admin' }),
    mk(-4, 60 * 24 * 14, { kind: 'field', key: 'cnc_start', from: plusDays(7), to: plusDays(14), impact: 'production', attention: false }),
    mk(-5, 60 * 24 * 20, { kind: 'gate', key: 'kickoff_locked', impact: 'both', attention: false }),
  ],
  2: [mk(-1, 60 * 24 * 3, { kind: 'stage', code: '03', from: 'pending', to: 'in_progress', impact: 'both', attention: false })],
  3: [mk(-1, 60 * 5, { kind: 'qa', n: 29, impact: 'production', attention: false, author: 'Piotr (plant)' })],
  4: [mk(-1, 60 * 24, { kind: 'container', no: 'MSKU 770114-1', to: 'picked', impact: 'both', attention: false })],
  5: [], 6: [],
})

export const currentStage = (project) => STAGE_CODES.find((c) => project.stages[c].status !== 'done') || '07'
export const cutAllowed = (project) =>
  project.kickoff.locked && !!project.sd.releasedBy && (!!project.sd.approvedBy || !!project.sd.exception)
export const kickoffChecksDone = (project) => Object.values(project.kickoff.checks).filter(Boolean).length
export const daysUntil = (isoDate) => Math.round((new Date(isoDate + 'T00:00:00') - new Date(new Date().toDateString())) / dayMs)

// Overall progress: finished stages count as 1, the running stage as its
// own fraction (QA uses windows produced, the rest count as half done).
export function projectProgress(project) {
  let total = 0
  for (const code of STAGE_CODES) {
    const st = project.stages[code].status
    if (st === 'done') total += 1
    else if (st === 'in_progress') total += stageFraction(project, code)
  }
  return total / STAGE_CODES.length
}
export function stageFraction(project, code) {
  const st = project.stages[code].status
  if (st === 'done') return 1
  if (st === 'pending') return 0
  if (code === '05' && project.qa.total > 0) return project.qa.done / project.qa.total
  if (code === '06' && project.containers.length > 0) return project.containers.filter((c) => c.status === 'picked').length / project.containers.length || 0.25
  return 0.5
}

export const accessLevel = (role, obj) => (role === 'owner' ? 'edit' : obj?.[role] || 'none')
export const tileLevel = (role, tile) => accessLevel(role, tile.access)

function blankProject(name, client) {
  return makeProject({
    offer: `OF-2026-0${180 + Math.floor(Math.random() * 60)}`, name, client,
    value: 0, m2: 0, system: '-', glass: '-', ral: '-', flow: 'i------', dates: [45, 75, 79, 121], qa: [0, 0],
  })
}

function storageReducer(state, a) {
  const log = (text) => [{ id: state.seq + 1, ts: a.ts, author: 'You (demo)', ...text }, ...state.storageLog]
  const patch = (fn) => state.inventory.map((it) => (it.id === a.id ? fn(it) : it))
  const it = state.inventory.find((x) => x.id === a.id)
  const done = (inventory, entry) => ({ ...state, inventory, storageLog: entry ? log(entry) : state.storageLog, seq: state.seq + 1, savedAt: a.ts })
  switch (a.type) {
    case 'invAdjust': {
      const n = Math.max(0, a.value)
      if (!it || n === it.onHand) return state
      return done(patch((x) => ({ ...x, onHand: n })), { kind: 'adjust', name: it.name, unit: it.unit, from: it.onHand, to: n })
    }
    case 'invConsume': {
      const n = Math.min(a.qty, it?.onHand ?? 0)
      if (!it || n <= 0) return state
      return done(patch((x) => ({ ...x, onHand: x.onHand - n, consumed: x.consumed + n })), { kind: 'consume', name: it.name, unit: it.unit, qty: n })
    }
    case 'invReceive': {
      if (!it || it.onOrder <= 0) return state
      return done(patch((x) => ({ ...x, onHand: x.onHand + x.onOrder, onOrder: 0 })), { kind: 'receive', name: it.name, unit: it.unit, qty: it.onOrder })
    }
    case 'invField':
      if (!it || it[a.key] === a.value) return state
      return done(patch((x) => ({ ...x, [a.key]: a.value })), { kind: 'field', name: it.name, key: a.key, from: it[a.key], to: a.value })
    case 'invAdd': {
      const next = item(`i${a.ts}`, a.cat, a.name, a.unit, a.loc || '-', '-', Math.max(0, a.onHand || 0))
      return done([...state.inventory, next], { kind: 'add', name: a.name, unit: a.unit, qty: next.onHand })
    }
    default:
      return state
  }
}

function reducer(state, a) {
  switch (a.type) {
    case 'role': return { ...state, role: a.role }
    case 'stageAccess':
      return { ...state, stageAccess: { ...state.stageAccess, [a.role]: { ...state.stageAccess[a.role], [a.code]: a.level } } }
    case 'invAdjust':
    case 'invConsume':
    case 'invReceive':
    case 'invAdd':
    case 'invField':
      return storageReducer(state, a)
    case 'addProject':
      return {
        ...state,
        projects: { ...state.projects, [a.id]: blankProject(a.name, a.client) },
        order: [a.id, ...state.order],
        events: { ...state.events, [a.id]: [] },
        savedAt: a.ts,
      }
    default:
      break
  }

  const project = state.projects[a.pid]
  if (!project) return state
  const commit = (next, ev) => ({
    ...state,
    projects: { ...state.projects, [a.pid]: next },
    events: ev ? { ...state.events, [a.pid]: [{ id: state.seq + 1, ts: a.ts, author: 'You (demo)', ack: false, ...ev }, ...(state.events[a.pid] || [])] } : state.events,
    seq: state.seq + 1,
    savedAt: a.ts,
  })
  const fieldChange = (key, value) => {
    if (project[key] === value) return state
    const impact = FIELD_IMPACT[key] || 'neutral'
    return commit({ ...project, [key]: value }, { kind: 'field', key, from: project[key], to: value, impact, attention: impact === 'both' })
  }
  const qaSet = (done) => {
    const n = Math.max(0, Math.min(project.qa.total, done))
    if (n === project.qa.done) return state
    return commit({ ...project, qa: { ...project.qa, done: n } }, { kind: 'qa', n, impact: 'production', attention: false })
  }
  const tile = project.tiles.find((t) => t.id === a.tileId)
  const snap = (t) => ({ label: t.label, labelKey: t.labelKey, field: t.field })
  const patchTile = (fn) => ({ ...project, tiles: project.tiles.map((t) => (t.id === a.tileId ? fn(t) : t)) })

  switch (a.type) {
    case 'field':
      return fieldChange(a.key, a.value)
    case 'stageStatus': {
      const cur = project.stages[a.code]
      if (cur.status === a.status) return state
      return commit({ ...project, stages: { ...project.stages, [a.code]: { ...cur, status: a.status } } }, { kind: 'stage', code: a.code, from: cur.status, to: a.status, impact: 'both', attention: false })
    }
    case 'stageNote': {
      const cur = project.stages[a.code]
      if (cur[a.noteKind] === a.text) return state
      return commit({ ...project, stages: { ...project.stages, [a.code]: { ...cur, [a.noteKind]: a.text } } }, { kind: 'note', code: a.code, noteKind: a.noteKind, impact: 'neutral', attention: false })
    }
    case 'kickoffCheck': {
      const on = !project.kickoff.checks[a.key]
      return commit({ ...project, kickoff: { ...project.kickoff, checks: { ...project.kickoff.checks, [a.key]: on } } }, { kind: 'check', key: a.key, on, impact: 'both', attention: false })
    }
    case 'lockKickoff':
      return commit({ ...project, kickoff: { ...project.kickoff, locked: true, by: 'You (demo)' } }, { kind: 'gate', key: 'kickoff_locked', impact: 'both', attention: true })
    case 'approveSD':
      return commit({ ...project, sd: { ...project.sd, approvedBy: `${project.client} (client)` } }, { kind: 'gate', key: 'sd_approved', impact: 'both', attention: true })
    case 'exceptionSD':
      return commit({ ...project, sd: { ...project.sd, exception: 'Anna Admin (owner)' } }, { kind: 'gate', key: 'sd_exception', impact: 'both', attention: true })
    case 'fab': {
      const on = !project.fab[a.key]
      return commit({ ...project, fab: { ...project.fab, [a.key]: on } }, { kind: 'fab', key: a.key, on, impact: 'production', attention: false })
    }
    case 'qa':
      return qaSet(project.qa.done + a.delta)
    case 'containerStatus': {
      const containers = project.containers.map((c, i) => (i === a.i ? { ...c, status: a.status, photos: a.status === 'ready' || a.status === 'picked' ? Math.max(c.photos, 6) : c.photos } : c))
      return commit({ ...project, containers }, { kind: 'container', no: project.containers[a.i].no, to: a.status, impact: 'both', attention: false })
    }
    case 'containerPacking': {
      const containers = project.containers.map((c, i) => (i === a.i ? { ...c, packing: a.value } : c))
      return commit({ ...project, containers }, null)
    }
    case 'addContainer':
      return commit({ ...project, containers: [...project.containers, container(`NEW-${project.containers.length + 1}`, 'planned')] }, { kind: 'containerAdded', impact: 'production', attention: false })
    case 'ack':
      return { ...state, events: { ...state.events, [a.pid]: state.events[a.pid].map((e) => (e.id === a.id ? { ...e, ack: true } : e)) } }

    // ---- tiles ----
    case 'tileValue': {
      if (!tile) return state
      if (tile.field === 'qa') return qaSet(a.value)
      if (tile.field) return fieldChange(tile.field, a.value)
      const next = tile.type === 'progress' ? Math.max(0, Math.min(tile.total, a.value)) : a.value
      if (tile.value === next) return state
      return commit(patchTile((t) => ({ ...t, value: next })), { kind: 'tile', tile: snap(tile), tileType: tile.type, from: tile.value, to: next, impact: 'neutral', attention: false })
    }
    case 'tileTotal': {
      if (!tile) return state
      const total = Math.max(0, a.value)
      if (tile.field === 'qa') {
        if (total === project.qa.total) return state
        return commit({ ...project, qa: { done: Math.min(project.qa.done, total), total } }, { kind: 'tileTotal', tile: snap(tile), from: project.qa.total, to: total, impact: 'production', attention: false })
      }
      if (total === tile.total) return state
      return commit(patchTile((t) => ({ ...t, total, value: Math.min(t.value, total) })), { kind: 'tileTotal', tile: snap(tile), from: tile.total, to: total, impact: 'neutral', attention: false })
    }
    case 'tileRename':
      if (!tile || !a.label.trim()) return state
      return commit(patchTile((t) => ({ ...t, label: a.label.trim() })), { kind: 'tileRenamed', tile: snap(tile), to: a.label.trim(), impact: 'neutral', attention: false })
    case 'tileAccess':
      if (!tile || tile.access[a.role] === a.level) return state
      return commit(patchTile((t) => ({ ...t, access: { ...t.access, [a.role]: a.level } })), { kind: 'tileAccess', tile: snap(tile), role: a.role, level: a.level, impact: 'neutral', attention: false })
    case 'tilePin':
      if (!tile) return state
      return commit(patchTile((t) => ({ ...t, pinned: !t.pinned })), null)
    case 'tileAdd': {
      const t = mkTile(`t${a.ts}`, a.group, a.tileType, {
        label: a.label,
        value: a.tileType === 'date' ? plusDays(7) : a.tileType === 'text' ? '' : 0,
        total: a.tileType === 'progress' ? 10 : null,
        pinned: false,
      })
      return commit({ ...project, tiles: [...project.tiles, t] }, { kind: 'tileAdded', tile: snap(t), impact: 'neutral', attention: false })
    }
    case 'tileRemove':
      if (!tile) return state
      return commit({ ...project, tiles: project.tiles.filter((t) => t.id !== a.tileId) }, { kind: 'tileRemoved', tile: snap(tile), impact: 'neutral', attention: false })
    default:
      return state
  }
}

const initState = () => {
  const projects = seedProjects()
  return {
    projects, order: Object.keys(projects).map(Number), events: seedEvents(), seq: 0, savedAt: null, role: 'owner', stageAccess: seedStageAccess(),
    inventory: seedInventory(),
    storageLog: [
      { id: -1, ts: Date.now() - 3 * 3600e3, author: 'Piotr (plant)', kind: 'consume', name: 'Reynaers CS 77 sash 6.5 m', unit: 'bars', qty: 24 },
      { id: -2, ts: Date.now() - 26 * 3600e3, author: 'Kasia (logistics)', kind: 'receive', name: 'ISPM-15 crate, vertical, empty', unit: 'crates', qty: 10 },
    ],
  }
}

const StoreCtx = createContext(null)
const Ctx = createContext(null)

// Holds every demo project; sits above the admin pages so the Projects list
// and a project page share the same edits.
export function HubStoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initState)
  const value = useMemo(() => ({ state, dispatch }), [state])
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

export function useHubStore() {
  const { state, dispatch } = useContext(StoreCtx)
  const { locale } = useLocale()
  const c = COPY[locale] || COPY.en
  return useMemo(() => ({
    ...state,
    c,
    locale,
    setRole: (role) => dispatch({ type: 'role', role }),
    setStageAccess: (role, code, level) => dispatch({ type: 'stageAccess', role, code, level }),
    adjustStock: (id, value) => dispatch({ type: 'invAdjust', id, value, ts: Date.now() }),
    consumeStock: (id, qty) => dispatch({ type: 'invConsume', id, qty, ts: Date.now() }),
    receiveStock: (id) => dispatch({ type: 'invReceive', id, ts: Date.now() }),
    setStockField: (id, key, value) => dispatch({ type: 'invField', id, key, value, ts: Date.now() }),
    addStockItem: (fields) => dispatch({ type: 'invAdd', ...fields, ts: Date.now() }),
    addProject: () => {
      const id = Math.max(0, ...state.order) + 1
      dispatch({ type: 'addProject', id, name: c.board.newName, client: c.board.newClient, ts: Date.now() })
      return id
    },
  }), [state, dispatch, c, locale])
}

// Scopes useHub() to one project, so the stage pieces stay project-agnostic.
export function HubProvider({ projectId = 1, children }) {
  const store = useHubStore()
  const { dispatch } = useContext(StoreCtx)
  const pid = Number(projectId)

  const api = useMemo(() => {
    const d = (action) => dispatch({ ...action, pid, ts: Date.now() })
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
      ack: (id) => d({ type: 'ack', id }),
      setTileValue: (tileId, value) => d({ type: 'tileValue', tileId, value }),
      setTileTotal: (tileId, value) => d({ type: 'tileTotal', tileId, value }),
      renameTile: (tileId, label) => d({ type: 'tileRename', tileId, label }),
      setTileAccess: (tileId, role, level) => d({ type: 'tileAccess', tileId, role, level }),
      toggleTilePin: (tileId) => d({ type: 'tilePin', tileId }),
      addTile: (group, label, tileType) => d({ type: 'tileAdd', group, label, tileType }),
      removeTile: (tileId) => d({ type: 'tileRemove', tileId }),
    }
  }, [dispatch, pid])

  const project = store.projects[pid]
  const value = useMemo(() => project && ({
    project,
    projectId: pid,
    events: store.events[pid] || [],
    savedAt: store.savedAt,
    role: store.role,
    setRole: store.setRole,
    stageAccess: store.stageAccess,
    setStageAccess: store.setStageAccess,
    inventory: store.inventory,
    stageLevel: (code) => accessLevel(store.role, Object.fromEntries(STAFF_ROLES.map((r) => [r, store.stageAccess[r][code]]))),
    tileLevel: (tile) => tileLevel(store.role, tile),
    c: store.c,
    locale: store.locale,
    ...api,
  }), [project, pid, store, api])

  if (!value) return null
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useHub() {
  return useContext(Ctx)
}
