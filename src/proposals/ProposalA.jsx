import { useState } from 'react'
import Icon from '../components/Icon.jsx'
import {
  AttentionList, DateCard, Editable, EventFeed, GateBanner, NoteBox, Panel, SavedIndicator, StageStepper, StatusSwitch, Tag,
  cutAllowed, currentStage, fmtMoney, stageName,
} from './parts.jsx'
import { useHub } from './hubStore.jsx'

function Fact({ label, children, internal }) {
  const { c } = useHub()
  return (
    <div className="rounded-xl border border-line bg-surface-soft px-3.5 py-3">
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow">{label}</p>
        {internal && <Tag tone="warn"><Icon name="lock" className="h-2.5 w-2.5" />{c.internal}</Tag>}
      </div>
      <div className="mt-1">{children}</div>
    </div>
  )
}

// Proposal A: everything about the project on one page; click a value to edit it.
export default function ProposalA() {
  const { project: p, c, locale, setField, setStageStatus, setStageNote } = useHub()
  const cur = currentStage(p)
  const [sel, setSel] = useState(cur)
  const st = p.stages[sel]

  return (
    <div className="grid grid-cols-1 gap-5">
      <section className="panel min-w-0 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
            <p className="eyebrow">{p.offer}</p>
            <div className="mt-1 max-w-2xl"><Editable big wrap value={p.name} onSave={(v) => setField('name', v)} /></div>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-muted">
              <span className="inline-flex items-center gap-1.5"><Icon name="building" className="h-3.5 w-3.5" />{p.client}</span>
              <span className="text-muted-2">·</span>
              <span className="inline-flex items-center gap-1.5"><Icon name="user" className="h-3.5 w-3.5" />{c.fields.owner}: <strong className="text-navy">{p.owner}</strong></span>
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <SavedIndicator />
            <span className="pill-accent">{cur} · {stageName(c, cur)}</span>
          </div>
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <StageStepper selected={sel} onSelect={setSel} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid min-w-0 gap-5">
          <Panel eyebrow={c.keyFacts}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Fact label={c.fields.m2}><Editable type="number" value={p.m2} display={`${p.m2} m²`} onSave={(v) => setField('m2', v)} /></Fact>
              <Fact label={c.fields.system}><Editable wrap value={p.system} onSave={(v) => setField('system', v)} /></Fact>
              <Fact label={c.fields.glass}><Editable wrap value={p.glass} onSave={(v) => setField('glass', v)} /></Fact>
              <Fact label={c.fields.ral}><Editable value={p.ral} onSave={(v) => setField('ral', v)} /></Fact>
              <Fact label={c.fields.po} internal><Editable value={p.po} onSave={(v) => setField('po', v)} /></Fact>
              <Fact label={c.fields.value} internal><Editable type="number" value={p.value} display={fmtMoney(p.value, locale)} onSave={(v) => setField('value', v)} /></Fact>
            </div>
          </Panel>

          <Panel eyebrow={c.dates}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <DateCard field="cnc_start" label={c.fields.cnc_start} />
              <DateCard field="ready_at_plant" label={c.fields.ready_at_plant} />
              <DateCard field="container_pickup" label={c.fields.container_pickup} />
              <DateCard field="eta" label={c.fields.eta} />
            </div>
          </Panel>

          <Panel
            eyebrow={`${c.stage} ${sel}`}
            title={stageName(c, sel)}
            right={<StatusSwitch value={st.status} onChange={(s) => setStageStatus(sel, s)} />}
          >
            {sel === '04' && <div className="mb-4"><GateBanner /></div>}
            {sel === '03' && !cutAllowed(p) && <div className="mb-4"><GateBanner /></div>}
            <div className="grid gap-4 md:grid-cols-2">
              <NoteBox
                label={c.notes}
                tag={c.client_visible}
                tagTone="ok"
                value={st.client}
                placeholder={c.notePlaceholder}
                onSave={(t) => setStageNote(sel, 'client', t)}
              />
              <NoteBox
                label={c.notes}
                tag={c.internal}
                tagTone="warn"
                value={st.internal}
                placeholder={c.notePlaceholder}
                onSave={(t) => setStageNote(sel, 'internal', t)}
              />
            </div>
          </Panel>
        </div>

        <aside className="grid content-start gap-5">
          <AttentionList />
          <EventFeed />
        </aside>
      </div>
    </div>
  )
}
