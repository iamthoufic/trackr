import { useMemo, useState } from 'react'
import { addDays, isoDate, parseDate, today, type Application } from '../model'
import { Icon, StageIcon } from './ui'

interface Entry { app: Application; day: string; text: string; planned: boolean }

export function Calendar({ apps, onOpen }: { apps: Application[]; onOpen: (id: string) => void }) {
  const now = today()
  const [month, setMonth] = useState(() => now.slice(0, 7))
  const [showApplied, setShowApplied] = useState(true)
  const first = parseDate(month + '-01')
  const shift = (n: number) => setMonth(isoDate(new Date(first.getFullYear(), first.getMonth() + n, 1)).slice(0, 7))
  const gridStart = addDays(first, -((first.getDay() + 6) % 7))
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  const weeks = Math.ceil((((first.getDay() + 6) % 7) + last.getDate()) / 7)
  const days = Array.from({ length: weeks * 7 }, (_, i) => isoDate(addDays(gridStart, i)))

  const byDay = useMemo(() => {
    const map = new Map<string, Entry[]>()
    const put = (e: Entry) => { if (e.day) map.set(e.day, [...(map.get(e.day) ?? []), e]) }
    for (const app of apps) {
      const who = app.company || app.role || 'Untitled'
      if (app.status !== 'closed') put({ app, day: app.nextOn, text: `${app.nextLabel || 'Next step'} · ${who}`, planned: true })
    }
    if (showApplied) for (const app of apps) put({ app, day: app.appliedOn, text: `Applied · ${app.company || app.role || 'Untitled'}`, planned: false })
    return map
  }, [apps, showApplied])

  const entry = (e: Entry) => (
    <button key={e.app.id + e.planned} className={`event ${e.planned ? 'planned' : ''}`} data-stage={e.app.status} onClick={() => onOpen(e.app.id)} title={e.text}>
      <StageIcon status={e.app.status} /><span>{e.text}</span>
    </button>
  )
  const agenda = days.filter((d) => d.startsWith(month) && byDay.has(d))
  const long = (d: string) => parseDate(d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })
  return (
    <div className="calendar">
      <div className="calendar-bar">
        <h2 aria-live="polite">{first.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>
        <button className="icon-button" aria-label="Previous month" onClick={() => shift(-1)}><Icon name="left" /></button>
        <button className="icon-button" aria-label="Next month" onClick={() => shift(1)}><Icon name="right" /></button>
        <button className="button small" onClick={() => setMonth(now.slice(0, 7))}>Today</button>
        <label className="check"><input type="checkbox" checked={showApplied} onChange={(e) => setShowApplied(e.target.checked)} />Show applied dates</label>
      </div>
      <div className="month">
        {days.slice(0, 7).map((d) => <div key={d} className="weekday">{parseDate(d).toLocaleDateString(undefined, { weekday: 'short' })}</div>)}
        {days.map((d) => (
          <div key={d} className={`day ${d.startsWith(month) ? '' : 'outside'} ${d === now ? 'now' : ''}`}>
            <time dateTime={d}>{+d.slice(8)}</time>{byDay.get(d)?.map(entry)}
          </div>))}
      </div>
      <div className="agenda">
        {agenda.length ? agenda.map((d) => <section key={d}><h3>{long(d)}</h3>{byDay.get(d)!.map(entry)}</section>)
          : <p className="muted">Nothing on the calendar this month.</p>}
      </div>
    </div>
  )
}
