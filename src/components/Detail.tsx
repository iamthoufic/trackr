import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { LIMITS, OUTCOMES, safeUrl, stageLabel, TYPES, type Application, type JobType, type Outcome, type Status } from '../model'
import { Combobox } from './Combobox'
import { LogoPicker } from './CompanyLogo'
import { Icon, StageIcon, StageSelect } from './ui'

type TextKey = 'company' | 'role' | 'nextLabel' | 'link' | 'location' | 'salary' | 'source' | 'contact' | 'resume' | 'notes' | 'website'

/** Tells the app that typed text is still waiting to be saved. */
export const TypingContext = createContext<(waiting: boolean) => void>(() => {})

/** Saves shortly after typing stops, and always before the panel or page goes away. */
function useDraft(saved: string, commit: (v: string) => void) {
  const [value, setValue] = useState(saved)
  const typing = useContext(TypingContext)
  const pending = useRef<string | null>(null)
  const timer = useRef(0)
  const latest = useRef(commit)
  latest.current = commit
  const flush = useRef(() => {
    clearTimeout(timer.current)
    if (pending.current === null) return
    const v = pending.current
    pending.current = null
    latest.current(v)
    typing(false)
  }).current
  useEffect(() => { if (pending.current === null) setValue(saved) }, [saved])
  useEffect(() => {
    addEventListener('pagehide', flush)
    return () => { removeEventListener('pagehide', flush); flush() }
  }, [flush])
  const change = (v: string) => {
    setValue(v)
    pending.current = v
    typing(true)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, 500)
  }
  return { value, change, flush }
}

function Text({ app, k, onPatch, ...rest }: {
  app: Application; k: TextKey; onPatch: (p: Partial<Application>) => void
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur'>) {
  const d = useDraft(app[k], (v) => onPatch({ [k]: v }))
  return <input id={`f-${k}`} type="text" maxLength={LIMITS[k]} autoComplete="off" {...rest} value={d.value} onChange={(e) => d.change(e.target.value)} onBlur={d.flush} />
}
function Source({ app, options, onPatch }: { app: Application; options: string[]; onPatch: (p: Partial<Application>) => void }) {
  const d = useDraft(app.source, (source) => onPatch({ source }))
  return <Combobox id="f-source" value={d.value} options={options} placeholder="Choose or type your own" maxLength={LIMITS.source}
    onType={d.change} onPick={(v) => { d.change(v); d.flush() }} onBlur={d.flush} />
}
function Notes({ app, onPatch }: { app: Application; onPatch: (p: Partial<Application>) => void }) {
  const d = useDraft(app.notes, (notes) => onPatch({ notes }))
  return <textarea id="f-notes" maxLength={LIMITS.notes} value={d.value} onChange={(e) => d.change(e.target.value)} onBlur={d.flush} placeholder="Job description, interview questions, who you spoke to…" />
}

export function Detail({ app, isNew, sources, saveStatus, onPatch, onMove, onDelete, onClose }: {
  app: Application; isNew: boolean; sources: string[]; saveStatus: string; onPatch: (p: Partial<Application>) => void
  onMove: (s: Status) => void; onDelete: () => void; onClose: () => void
}) {
  const root = useRef<HTMLElement>(null)
  const [startedNew] = useState(isNew)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    if (isNew) root.current?.querySelector<HTMLInputElement>('#f-role')?.focus()
    else root.current?.focus()
    return () => back?.focus?.()
  }, [])
  const url = safeUrl(app.link)
  const field = (k: TextKey, label: string, placeholder: string) => (
    <div className="field"><label htmlFor={`f-${k}`}>{label}</label><Text app={app} k={k} onPatch={onPatch} placeholder={placeholder} /></div>
  )
  return (
    <aside className="detail" role="dialog" aria-modal="true" aria-label={app.role || 'New application'} ref={root} tabIndex={-1}>
      <div className="detail-bar">
        <h2>{startedNew ? 'New application' : 'Edit application'}</h2>
        {!isNew && <button className="icon-button" aria-label="Delete application" onClick={onDelete}><Icon name="trash" /></button>}
        <button className="icon-button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
      </div>
      <div className="detail-body">
        <LogoPicker app={app} onPatch={onPatch} />
        <div className="fields">
          {field('role', 'Role', 'Software Engineer Intern')}
          {field('company', 'Company', 'Who you’re applying to')}
          <div className="field"><label htmlFor="f-status">Stage</label><StageSelect id="f-status" label="Stage" value={app.status} onChange={onMove} /></div>
          {app.status === 'closed' && (
            <div className="field"><label htmlFor="f-outcome">Outcome</label>
              <select id="f-outcome" value={app.outcome} onChange={(e) => onPatch({ outcome: e.target.value as Outcome })}>{OUTCOMES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</select></div>
          )}
          <div className="field"><label htmlFor="f-type">Type</label>
            <select id="f-type" value={app.type} onChange={(e) => onPatch({ type: e.target.value as JobType })}>{TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></div>
          <div className="field"><label htmlFor="f-applied">Applied on</label><input id="f-applied" type="date" max="9999-12-31" value={app.appliedOn} onChange={(e) => onPatch({ appliedOn: e.target.value })} /></div>
          <div className="field"><label htmlFor="f-next">Next date</label><input id="f-next" type="date" max="9999-12-31" value={app.nextOn} onChange={(e) => onPatch({ nextOn: e.target.value })} /></div>
          {field('nextLabel', 'Next step', 'Interview, deadline, follow-up…')}
          {field('location', 'Location', 'City or remote')}
          <div className="field"><label htmlFor="f-link">Job link</label><Text app={app} k="link" onPatch={onPatch} placeholder="Paste the job posting’s address" inputMode="url" />
            {url && <a className="icon-button" href={url} target="_blank" rel="noopener noreferrer" aria-label="Open job link in a new tab"><Icon name="open" /></a>}</div>
          <div className="field"><label htmlFor="f-website">Company website</label><Text app={app} k="website" onPatch={onPatch} placeholder="Finds the logo, e.g. acme.com" inputMode="url" /></div>
          {field('salary', 'Pay', 'Salary or stipend')}
          <div className="field"><label htmlFor="f-source">Source</label><Source app={app} options={sources} onPatch={onPatch} /></div>
          {field('contact', 'Contact', 'Recruiter or referrer')}
          {field('resume', 'Résumé used', 'Which version you sent')}
          <div className="field full"><label htmlFor="f-notes">Notes</label><Notes app={app} onPatch={onPatch} /></div>
        </div>
        {!startedNew && <><h3>History</h3><ol className="history">{[...app.history].reverse().map((h, i) => (
          <li key={i}><StageIcon status={h.status} />{stageLabel(h.status)}<time>{new Date(h.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</time></li>))}</ol></>}
      </div>
      <div className="detail-foot">
        <span className="muted" role="status">{isNew ? 'Add a role or company to save' : saveStatus}</span>
        <button className="button primary" onClick={onClose}>{isNew ? 'Close' : 'Done'}</button>
      </div>
    </aside>
  )
}
