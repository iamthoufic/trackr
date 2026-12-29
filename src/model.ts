import { isUploadedLogo } from './companies'

export const STAGES = [
  { id: 'saved', label: 'Saved' },
  { id: 'applied', label: 'Applied' },
  { id: 'assessment', label: 'Assessment' },
  { id: 'interview', label: 'Interview' },
  { id: 'offer', label: 'Offer' },
  { id: 'closed', label: 'Closed' },
] as const
export type Status = (typeof STAGES)[number]['id']

export const TYPES = [
  { id: 'internship', label: 'Internship' },
  { id: 'full-time', label: 'Full-time' },
  { id: 'part-time', label: 'Part-time' },
  { id: 'contract', label: 'Contract' },
] as const
export type JobType = (typeof TYPES)[number]['id']

export const OUTCOMES = [
  { id: 'rejected', label: 'Rejected' },
  { id: 'no_reply', label: 'No reply' },
  { id: 'withdrew', label: 'I withdrew' },
] as const
export type Outcome = (typeof OUTCOMES)[number]['id'] | ''

/** Common answers to "where did you find it?". People can type anything else. */
export const SOURCES = ['LinkedIn', 'Indeed', 'Naukri', 'Internshala', 'Unstop', 'Glassdoor', 'Wellfound', 'Handshake', 'Careers page', 'Referral', 'Campus placement', 'Recruiter', 'Job fair']

export interface Application {
  id: string
  company: string
  role: string
  type: JobType
  status: Status
  outcome: Outcome
  /** Local calendar dates, YYYY-MM-DD or empty. */
  appliedOn: string
  nextOn: string
  nextLabel: string
  link: string
  location: string
  salary: string
  source: string
  contact: string
  resume: string
  notes: string
  /** The employer's site, used to find its logo. */
  website: string
  /** Empty to find one automatically, 'none' for initials, or an uploaded picture as a data URL. */
  logo: string
  history: { status: Status; at: number }[]
  order: number
  createdAt: number
  updatedAt: number
}

export const LIMITS: Partial<Record<keyof Application, number>> = {
  company: 200, role: 200, nextLabel: 200, link: 2000, location: 200, salary: 200,
  source: 200, contact: 300, resume: 200, notes: 20000, website: 200, appliedOn: 10, nextOn: 10,
}

export const stageLabel = (s: Status) => STAGES.find((x) => x.id === s)!.label
export const typeLabel = (t: JobType) => TYPES.find((x) => x.id === t)!.label
export const outcomeLabel = (o: Outcome) => OUTCOMES.find((x) => x.id === o)?.label ?? ''
const rank = (s: Status) => STAGES.findIndex((x) => x.id === s)

const pad = (n: number) => String(n).padStart(2, '0')
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const today = () => isoDate(new Date())
export const parseDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d)
}
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
/** Whole calendar days from a to b, unaffected by daylight saving. */
export const daysBetween = (a: string, b: string) =>
  Math.round((Date.parse(b + 'T00:00Z') - Date.parse(a + 'T00:00Z')) / 864e5)
export const isValidDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDate(parseDate(s)) === s

export function formatDate(s: string) {
  if (!isValidDate(s)) return ''
  const d = parseDate(s)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) })
}

export function relativeDay(s: string, now = today()) {
  const n = daysBetween(now, s)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n < 0) return `${-n} days ago`
  return n < 7 ? parseDate(s).toLocaleDateString(undefined, { weekday: 'long' }) : formatDate(s)
}

export function newApplication(patch: Partial<Application> = {}): Application {
  const now = Date.now()
  const status = patch.status ?? 'saved'
  return {
    id: crypto.randomUUID(), company: '', role: '', type: 'internship',
    outcome: status === 'closed' ? 'rejected' : '',
    appliedOn: status === 'saved' ? '' : today(),
    nextOn: '', nextLabel: '', link: '', location: '', salary: '', source: '', contact: '', resume: '', notes: '', website: '', logo: '',
    order: now, createdAt: now, updatedAt: now,
    ...patch, status,
    history: patch.history ?? [{ status, at: now }],
  }
}

/** Everything that changes when an application moves stage. */
export function moveTo(app: Application, status: Status): Partial<Application> {
  if (app.status === status) return {}
  // Moving backwards is a correction, so later stages are forgotten rather than counted as reached.
  const kept = status === 'closed' ? app.history : app.history.filter((h) => rank(h.status) < rank(status))
  return {
    status,
    outcome: status === 'closed' ? 'rejected' : '',
    history: [...kept, { status, at: Date.now() }].slice(-100),
    ...(status !== 'saved' && !app.appliedOn ? { appliedOn: today() } : {}),
  }
}

/** Furthest open stage this application got to. */
export function furthest(app: Application): Status {
  return app.history.reduce<Status>(
    (best, h) => (h.status !== 'closed' && rank(h.status) > rank(best) ? h.status : best),
    app.status === 'closed' ? (app.appliedOn ? 'applied' : 'saved') : app.status,
  )
}

export const FOLLOW_UP_DAYS = 14
/** Applied a while ago, no reply, nothing planned. */
export function needsFollowUp(app: Application, now = today()) {
  return app.status === 'applied' && !app.nextOn && isValidDate(app.appliedOn)
    && daysBetween(app.appliedOn, now) >= FOLLOW_UP_DAYS
}

/** Only ever returns http(s) links, so a pasted javascript: URL can't run. */
export function safeUrl(raw: string): string | null {
  const s = raw.trim()
  if (!s) return null
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(s) ? s : 'https://' + s)
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null
  } catch {
    return null
  }
}

const isIn = <T extends string>(list: readonly { id: T }[], v: unknown): v is T => list.some((x) => x.id === v)

/** Turn stored or imported data of any vintage into a complete application. */
export function normalize(raw: Record<string, unknown>, id: string): Application {
  const str = (k: keyof Application) => String(raw[k] ?? '').slice(0, LIMITS[k] ?? 200)
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
  const status: Status = isIn(STAGES, raw.status) ? raw.status : 'saved'
  const createdAt = num(raw.createdAt, Date.now())
  const history = (Array.isArray(raw.history) ? raw.history : [])
    .filter((h) => h && isIn(STAGES, h.status) && typeof h.at === 'number')
    .map((h) => ({ status: h.status as Status, at: h.at as number })).slice(-100)
  return {
    id, company: str('company'), role: str('role'),
    type: isIn(TYPES, raw.type) ? raw.type : 'full-time',
    status, outcome: status !== 'closed' ? '' : isIn(OUTCOMES, raw.outcome) ? raw.outcome : 'rejected',
    appliedOn: isValidDate(str('appliedOn')) ? str('appliedOn') : '',
    nextOn: isValidDate(str('nextOn')) ? str('nextOn') : '',
    nextLabel: str('nextLabel'), link: str('link'), location: str('location'), salary: str('salary'),
    source: str('source'), contact: str('contact'), resume: str('resume'), notes: str('notes'),
    website: str('website'), logo: raw.logo === 'none' || (typeof raw.logo === 'string' && isUploadedLogo(raw.logo)) ? raw.logo as string : '',
    history: history.length ? history : [{ status, at: createdAt }],
    order: num(raw.order, createdAt), createdAt, updatedAt: num(raw.updatedAt, createdAt),
  }
}
