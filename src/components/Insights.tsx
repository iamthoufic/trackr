import { formatDate, needsFollowUp, type Application } from '../model'
import { bySource, funnel, weekly } from '../stats'

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : '–')
const plural = (n: number, s: string) => `${n} ${s}${n === 1 ? '' : 's'}`

export function Insights({ apps, onOpen }: { apps: Application[]; onOpen: (id: string) => void }) {
  const steps = funnel(apps)
  const [applied, replied, interviewed, offers] = steps.map((s) => s.count)
  const weeks = weekly(apps)
  const top = Math.max(1, ...weeks.map((w) => w.count))
  const sources = bySource(apps)
  const quiet = apps.filter((a) => needsFollowUp(a)).sort((a, b) => a.appliedOn.localeCompare(b.appliedOn))
  if (!applied) return <p className="blank">Insights appear once you’ve moved an application to Applied.</p>
  return (
    <div className="insights">
      <section className="headline">
        <h2>{replied ? `${replied} of ${plural(applied, 'application')} got a reply` : `${plural(applied, 'application')} sent, no replies yet`}</h2>
        <dl>
          <div><dt>Reply rate</dt><dd>{pct(replied, applied)}</dd></div>
          <div><dt>Interview rate</dt><dd>{pct(interviewed, applied)}</dd></div>
          <div><dt>Offers</dt><dd>{offers}</dd></div>
        </dl>
      </section>
      <section>
        <h3>How far applications get</h3>
        <div className="bars">{steps.map((s) => (
          <div key={s.label} className="bar-row" tabIndex={0} data-tip={`${pct(s.count, applied)} of everything you sent`}>
            <span>{s.label}</span><span className="track"><i style={{ width: `${(s.count / applied) * 100}%` }} /></span><b>{s.count}</b>
          </div>))}</div>
        <p className="muted small-text">Rejections count as replies. Applications closed as “No reply” don’t.</p>
      </section>
      <section>
        <h3>Sent each week</h3>
        <div className="weeks">{weeks.map((w, i) => (
          <div key={w.from} className="week" tabIndex={0} aria-label={`Week of ${formatDate(w.from)}: ${w.count}`} data-tip={`Week of ${formatDate(w.from)}: ${w.count}`}>
            <span className="cap">{w.count > 0 && (w.count === top || i === weeks.length - 1) ? w.count : ''}</span>
            <i style={{ height: `${(w.count / top) * 120}px` }} />
            <span className="tick">{i % 4 === 0 || i === weeks.length - 1 ? formatDate(w.from) : ''}</span>
          </div>))}</div>
      </section>
      <section>
        <h3>Where replies come from</h3>
        <table className="plain"><thead><tr><th>Source</th><th>Sent</th><th>Replies</th></tr></thead>
          <tbody>{sources.map((s) => <tr key={s.label}><td>{s.label}</td><td>{s.sent}</td><td>{s.replied}</td></tr>)}</tbody></table>
      </section>
      <section>
        <h3>Worth a follow-up</h3>
        {quiet.length ? <ul className="quiet-list">{quiet.slice(0, 8).map((a) => (
          <li key={a.id}><button onClick={() => onOpen(a.id)}><strong>{a.company || a.role}</strong><span>Applied {formatDate(a.appliedOn)}</span></button></li>))}</ul>
          : <p className="muted">Nothing has been quiet for more than two weeks.</p>}
      </section>
    </div>
  )
}
