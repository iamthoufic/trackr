import { useMemo, useState } from 'react'
import {
  closestCorners, DndContext, DragOverlay, KeyboardSensor, MouseSensor, pointerWithin, TouchSensor, useDroppable,
  useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragOverEvent,
} from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { formatDate, needsFollowUp, outcomeLabel, relativeDay, STAGES, stageLabel, today, typeLabel, type Application, type Status } from '../model'
import { Icon, StageIcon } from './ui'
import { CompanyLogo } from './CompanyLogo'

type Columns = Record<Status, string[]>
const pointerFirst: CollisionDetection = (args) => {
  const hits = pointerWithin(args)
  // Prefer a card over the column that contains it.
  const cards = hits.filter((h) => !STAGES.some((s) => s.id === h.id))
  return cards.length ? cards : hits.length ? hits : closestCorners(args)
}

function CardBody({ app }: { app: Application }) {
  const now = today()
  const open = app.status !== 'closed'
  return <>
    <span className="card-top">
      <CompanyLogo app={app} />
      <span className="card-names"><strong>{app.role || 'Untitled role'}</strong><span>{app.company || 'No company yet'}</span></span>
    </span>
    {open && app.nextOn && (
      <span className={`next ${app.nextOn < now ? 'late' : ''}`}><Icon name="calendar" />{relativeDay(app.nextOn)}{app.nextLabel && ` · ${app.nextLabel}`}</span>
    )}
    <span className="meta">
      {!open && app.outcome && <span>{outcomeLabel(app.outcome)}</span>}
      <span>{typeLabel(app.type)}</span>
      {app.location && <span>{app.location}</span>}
      {needsFollowUp(app) ? <span className="date quiet">No reply since {formatDate(app.appliedOn)}</span>
        : app.appliedOn && <span className="date">Applied {formatDate(app.appliedOn)}</span>}
    </span>
  </>
}

function Card({ app, onOpen }: { app: Application; onOpen: (id: string) => void }) {
  const { setNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({ id: app.id })
  return (
    <div ref={setNodeRef} className="card" data-dragging={isDragging || undefined}
      style={{ transform: CSS.Translate.toString(transform), transition }} {...attributes} {...listeners}
      onClick={() => onOpen(app.id)}
      onKeyDown={(e) => { if (e.key === 'Enter' && !isDragging) { e.preventDefault(); onOpen(app.id) } else listeners?.onKeyDown?.(e) }}>
      <CardBody app={app} />
    </div>
  )
}

function Column({ status, ids, byId, onOpen, onNew }: {
  status: Status; ids: string[]; byId: Map<string, Application>; onOpen: (id: string) => void; onNew: (s: Status) => void
}) {
  const { setNodeRef } = useDroppable({ id: status })
  return (
    <section className="column" data-stage={status} aria-label={`${stageLabel(status)}, ${ids.length}`} ref={setNodeRef}>
      <header>
        <StageIcon status={status} /><h2>{stageLabel(status)}</h2><span className="count">{ids.length}</span>
        <button className="icon-button" aria-label={`Add to ${stageLabel(status)}`} onClick={() => onNew(status)}><Icon name="plus" /></button>
      </header>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="cards">
          {ids.map((id) => byId.get(id)).map((a) => a && <Card key={a.id} app={a} onOpen={onOpen} />)}
          <button className="add-row" onClick={() => onNew(status)}><Icon name="plus" />New</button>
        </div>
      </SortableContext>
    </section>
  )
}

export function Board({ apps, onOpen, onNew, onPlace }: {
  apps: Application[]; onOpen: (id: string) => void; onNew: (s: Status) => void
  onPlace: (id: string, status: Status, order: number) => void
}) {
  const [active, setActive] = useState<string | null>(null)
  const [preview, setPreview] = useState<Columns | null>(null)
  const byId = useMemo(() => new Map(apps.map((a) => [a.id, a])), [apps])
  const settled = useMemo(() => {
    const sorted = [...apps].sort((a, b) => b.order - a.order)
    return Object.fromEntries(STAGES.map((s) => [s.id, sorted.filter((a) => a.status === s.id).map((a) => a.id)])) as Columns
  }, [apps])
  const columns = preview ?? settled
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] } }),
  )
  const columnOf = (cols: Columns, id: string) =>
    STAGES.some((s) => s.id === id) ? (id as Status) : STAGES.find((s) => cols[s.id].includes(id))?.id

  function over({ active, over }: DragOverEvent) {
    if (!over) return
    setPreview((p) => {
      const cols = p ?? settled
      const id = String(active.id)
      const from = columnOf(cols, id)
      const to = columnOf(cols, String(over.id))
      if (!from || !to || from === to) return cols
      const target = cols[to]
      const at = target.indexOf(String(over.id))
      return { ...cols, [from]: cols[from].filter((x) => x !== id), [to]: at < 0 ? [...target, id] : target.toSpliced(at, 0, id) }
    })
  }
  function end({ active, over }: DragEndEvent) {
    const id = String(active.id)
    const status = columnOf(columns, id)
    setActive(null)
    setPreview(null)
    if (!over || !status) return
    let ids = columns[status]
    const at = ids.indexOf(String(over.id))
    if (at >= 0) ids = arrayMove(ids, ids.indexOf(id), at)
    if (status === byId.get(id)?.status && ids.join() === settled[status].join()) return
    const i = ids.indexOf(id)
    const above = byId.get(ids[i - 1])?.order
    const below = byId.get(ids[i + 1])?.order
    const order = above === undefined ? Math.max(Date.now(), (below ?? 0) + 1) : below === undefined ? above - 1000 : (above + below) / 2
    onPlace(id, status, order)
  }
  const dragged = active && byId.get(active)
  return (
    <DndContext sensors={sensors} collisionDetection={pointerFirst}
      onDragStart={(e) => { setActive(String(e.active.id)); setPreview(settled) }} onDragOver={over} onDragEnd={end}
      onDragCancel={() => { setActive(null); setPreview(null) }}>
      <div className="board">
        {STAGES.map((s) => <Column key={s.id} status={s.id} ids={columns[s.id]} byId={byId} onOpen={onOpen} onNew={onNew} />)}
      </div>
      <DragOverlay dropAnimation={null}>{dragged && <div className="card lifted"><CardBody app={dragged} /></div>}</DragOverlay>
    </DndContext>
  )
}
