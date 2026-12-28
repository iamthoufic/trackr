import { addDays, furthest, isoDate, parseDate, today, type Application } from './model'

export function funnel(apps: Application[]) {
  const applied = apps.filter((a) => a.status !== 'saved' && furthest(a) !== 'saved')
  const past = (...s: string[]) => applied.filter((a) => s.includes(furthest(a)))
  const replied = applied.filter(
    (a) => ['assessment', 'interview', 'offer'].includes(furthest(a)) || (a.status === 'closed' && a.outcome === 'rejected'),
  )
  return [
    { label: 'Applied', count: applied.length },
    { label: 'Got a reply', count: replied.length },
    { label: 'Interviewed', count: past('interview', 'offer').length },
    { label: 'Offer', count: past('offer').length },
  ]
}

/** Applications sent per week (Monday start), oldest first. */
export function weekly(apps: Application[], weeks = 12, now = today()) {
  const d = parseDate(now)
  const monday = addDays(d, -((d.getDay() + 6) % 7))
  return Array.from({ length: weeks }, (_, i) => {
    const start = addDays(monday, (i - weeks + 1) * 7)
    const from = isoDate(start)
    const to = isoDate(addDays(start, 7))
    return { from, count: apps.filter((a) => a.appliedOn >= from && a.appliedOn < to).length }
  })
}

export function bySource(apps: Application[]) {
  const map = new Map<string, { label: string; sent: number; replied: number }>()
  for (const a of apps) {
    if (a.status === 'saved') continue
    const label = a.source.trim() || 'Not recorded'
    const row = map.get(label.toLowerCase()) ?? { label, sent: 0, replied: 0 }
    row.sent += funnel([a])[0].count
    row.replied += funnel([a])[1].count
    map.set(label.toLowerCase(), row)
  }
  return [...map.values()].filter((r) => r.sent).sort((a, b) => b.sent - a.sent)
}
