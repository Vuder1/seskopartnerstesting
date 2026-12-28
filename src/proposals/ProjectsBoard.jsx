import { NavLink, useNavigate, useParams } from 'react-router-dom'
import Icon from '../components/Icon.jsx'
import { BackLink } from '../components/ui.jsx'
import { RoadmapBar, RoleSwitch } from './parts.jsx'
import { MiniTile } from './tiles.jsx'
import { HubProvider, currentStage, tileLevel, useHubStore } from './hubStore.jsx'
import ProposalB from './ProposalB.jsx'

// Demo Projects tab: one row per project in three columns -
// who it is for, its key facts and dates, and how far along it is.

const COLS = 'lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.55fr)_minmax(0,1.05fr)]'

function BoardRow({ id }) {
  const { projects, role, c, locale } = useHubStore()
  const p = projects[id]
  const tiles = p.tiles.filter((t) => t.pinned && tileLevel(role, t) !== 'none')
  const finished = currentStage(p) === '07' && p.stages['07'].status === 'done'

  return (
    <li>
      <NavLink
        to={`/admin/projects/${id}`}
        className={`grid gap-5 rounded-panel border border-line bg-white p-5 shadow-panel transition-colors hover:border-navy/25 ${COLS}`}
      >
        <div className="min-w-0">
          <p className="eyebrow">{p.offer}</p>
          <p className="mt-1 text-[16px] font-extrabold leading-snug tracking-[-0.02em] text-navy">{p.name}</p>
          <p className="mt-1 flex items-center gap-1.5 text-[12px] font-semibold text-muted">
            <Icon name="building" className="h-3.5 w-3.5 flex-none" />
            <span className="truncate">{p.client}</span>
          </p>
          <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-bold text-muted-2">
            <Icon name="user" className="h-3 w-3" />{p.owner}
            {finished && <span className="pill-ok ml-1">{c.board.complete}</span>}
          </p>
        </div>

        <div className="min-w-0">
          <p className="eyebrow mb-2 lg:hidden">{c.board.tiles}</p>
          {tiles.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tiles.map((t) => <MiniTile key={t.id} tile={t} project={p} c={c} locale={locale} />)}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-line px-3 py-4 text-center text-[12px] text-muted-2">{c.board.noTiles}</p>
          )}
        </div>

        <div className="min-w-0 lg:border-l lg:border-line lg:pl-5">
          <p className="eyebrow mb-2 lg:hidden">{c.board.roadmap}</p>
          <RoadmapBar project={p} c={c} />
        </div>
      </NavLink>
    </li>
  )
}

export default function ProjectsBoard() {
  const store = useHubStore()
  const { order, c, role } = store
  const navigate = useNavigate()
  const canCreate = role === 'owner' || role === 'salesEng'

  return (
    <HubProvider projectId={order[0]}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <RoleSwitch />
        {canCreate && (
          <button type="button" onClick={() => navigate(`/admin/projects/${store.addProject()}`)} className="btn-primary !px-4 !py-2">
            <Icon name="plus" className="h-4 w-4" />{c.board.newProject}
          </button>
        )}
      </div>
      <p className="mb-4 text-[12px] text-muted">{c.board.count(order.length)} · {c.board.hint}</p>

      <div className={`mb-2 hidden gap-5 px-5 lg:grid ${COLS}`}>
        <p className="eyebrow">{c.board.project}</p>
        <p className="eyebrow">{c.board.tiles}</p>
        <p className="eyebrow pl-5">{c.board.roadmap}</p>
      </div>
      <ol className="grid gap-3">
        {order.map((id) => <BoardRow key={id} id={id} />)}
      </ol>
      <p className="mt-6 text-center text-[11px] text-muted-2">{c.legend}</p>
    </HubProvider>
  )
}

// Demo project page: the chosen proposal B for one project.
export function ProjectWorkbenchPage() {
  const { id } = useParams()
  const { projects, c } = useHubStore()
  if (!projects[Number(id)]) {
    return (
      <div>
        <BackLink to="/admin/projects">{c.board.back}</BackLink>
        <p className="mt-6 text-sm text-muted">Not found.</p>
      </div>
    )
  }
  return (
    <HubProvider projectId={id}>
      <BackLink to="/admin/projects">{c.board.back}</BackLink>
      <ProposalB />
      <p className="mt-6 text-center text-[11px] text-muted-2">{c.legend}</p>
    </HubProvider>
  )
}
