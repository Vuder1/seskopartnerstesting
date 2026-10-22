import { Navigate, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader.jsx'
import Icon from '../components/Icon.jsx'
import { Tabs } from '../components/ui.jsx'
import { HubProvider, useHub } from './hubStore.jsx'
import ProposalA from './ProposalA.jsx'
import ProposalB from './ProposalB.jsx'
import ProposalC from './ProposalC.jsx'
import Roadmap from './Roadmap.jsx'

const VARIANTS = { a: ProposalA, b: ProposalB, c: ProposalC, roadmap: Roadmap }

function Inner({ variant }) {
  const { c } = useHub()
  const navigate = useNavigate()
  const View = VARIANTS[variant]
  const pitch = c.pitch[variant]

  const tabs = [
    { key: 'a', label: c.tabs.a },
    { key: 'b', label: c.tabs.b },
    { key: 'c', label: c.tabs.c },
    { key: 'roadmap', label: c.tabs.roadmap },
    { key: 'today', label: c.tabs.today },
  ]

  return (
    <>
      <PageHeader eyebrow={c.eyebrow} title={c.title} subtitle={c.sub} />

      <div className="mb-5 overflow-x-auto pb-1">
        <Tabs
          className="min-w-max"
          items={tabs}
          value={variant}
          onChange={(key) => navigate(key === 'today' ? '/admin/projects/1' : `/admin/proposals/${key}`)}
        />
      </div>

      {pitch && (
        <div className="mb-5 flex items-start gap-3 rounded-xl border border-navy/15 bg-white px-4 py-3 shadow-panel">
          <Icon name="layers" className="mt-0.5 h-4 w-4 flex-none text-accent-600" />
          <div>
            <p className="text-[13px] font-semibold text-navy">{pitch.idea}</p>
            <p className="mt-0.5 text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-2">{pitch.best}</p>
          </div>
        </div>
      )}

      <View />
      <p className="mt-6 text-center text-[11px] text-muted-2">{c.legend}</p>
    </>
  )
}

// Demo-only page: three layouts for the project edit page + the rollout plan.
// The provider sits above the tab switch so edits survive moving between tabs.
export default function ProposalsPage() {
  const { variant } = useParams()
  if (!VARIANTS[variant]) return <Navigate to="/admin/proposals/a" replace />
  return (
    <HubProvider>
      <Inner variant={variant} />
    </HubProvider>
  )
}
