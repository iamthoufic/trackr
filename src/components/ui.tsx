import { useEffect, useRef, useState, type ReactNode } from 'react'
import { STAGES, stageLabel, type Status } from '../model'

const paths = {
  board: 'M3 3h4v10H3zM9 3h4v6H9z', table: 'M2.5 3.5h11v9h-11zM2.5 6.5h11M2.5 9.5h11M6.5 6.5v6',
  calendar: 'M2.5 4h11v9.5h-11zM2.5 7h11M5.5 2.5V5M10.5 2.5V5', insights: 'M3 13V9M8 13V3M13 13V6.5',
  search: 'M7 11.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM10.5 10.5 14 14', plus: 'M8 3v10M3 8h10',
  sun: 'M8 10.8a2.8 2.8 0 1 0 0-5.6 2.8 2.8 0 0 0 0 5.6zM8 1.5v1.3M8 13.2v1.3M1.5 8h1.3M13.2 8h1.3M3.4 3.4l.9.9M11.7 11.7l.9.9M12.6 3.4l-.9.9M4.3 11.7l-.9.9', moon: 'M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8z',
  close: 'M4 4l8 8M12 4l-8 8', more: 'M3.5 8h.01M8 8h.01M12.5 8h.01', left: 'M10 3.5 5.5 8l4.5 4.5',
  right: 'M6 3.5 10.5 8 6 12.5', open: 'M6.5 3.5h-3v9h9v-3M9 3h4v4M13 3 7.5 8.5', trash: 'M3 4.5h10M6 4.5V3h4v1.5M4.5 4.5l.5 9h6l.5-9',
}
export const Icon = ({ name }: { name: keyof typeof paths }) => (
  <svg className={`icon icon-${name}`} viewBox="0 0 16 16" aria-hidden="true"><path d={paths[name]} /></svg>
)

/** A dial that fills as an application progresses, so stages differ by shape as well as colour. */
export function StageIcon({ status }: { status: Status }) {
  const share = { saved: 0, applied: 0.25, assessment: 0.5, interview: 0.75, offer: 1, closed: 0 }[status]
  const a = share * 2 * Math.PI
  return (
    <svg className="stage-icon" data-stage={status} viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.2" className="ring" strokeDasharray={status === 'saved' ? '2 1.9' : undefined} />
      {share > 0 && share < 1 && (
        <path className="fill" d={`M8 8V4A4 4 0 ${share > 0.5 ? 1 : 0} 1 ${8 + 4 * Math.sin(a)} ${8 - 4 * Math.cos(a)}Z`} />
      )}
      {status === 'offer' && <><circle className="fill" cx="8" cy="8" r="6.2" /><path className="tick" d="m5.3 8.2 1.9 1.9 3.5-3.9" /></>}
      {status === 'closed' && <path className="ring" d="m6 6 4 4M10 6l-4 4" />}
    </svg>
  )
}

export function StageSelect({ value, onChange, label, id }: { value: Status; onChange: (s: Status) => void; label: string; id?: string }) {
  return (
    <span className="stage-select" data-stage={value}>
      <StageIcon status={value} />{stageLabel(value)}
      <select id={id} aria-label={label} value={value} onChange={(e) => onChange(e.target.value as Status)}>
        {STAGES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>
    </span>
  )
}

export function Monogram({ name }: { name: string }) {
  const hue = [...name.toLowerCase()].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
  return <span className="monogram" style={{ '--h': hue } as React.CSSProperties} aria-hidden="true">{[...name.trim()][0]?.toUpperCase() ?? '?'}</span>
}

/** The site mark, drawn in the theme's own ink so it stands out on light and dark. */
export const Logo = ({ size }: { size: number }) => (
  <svg className="logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" rx="8.5" /><circle cx="16" cy="16" r="8.5" /><path d="M16 11a5 5 0 1 1-5 5h5z" />
  </svg>
)

export function Menu({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      root.current?.querySelector('button')?.focus()
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc, true)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc, true) }
  }, [open])
  return (
    <div className="menu" ref={root}>
      <button className="icon-button" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>{icon}</button>
      {open && <div className="menu-panel" onClick={(e) => { if ((e.target as Element).closest('[data-close]')) setOpen(false) }}>{children}</div>}
    </div>
  )
}
