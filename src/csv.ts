import {
  isoDate, isValidDate, newApplication, normalize, outcomeLabel, stageLabel, typeLabel,
  type Application, type JobType, type Outcome, type Status,
} from './model'

const COLUMNS: [string, (a: Application) => string][] = [
  ['Company', (a) => a.company], ['Role', (a) => a.role], ['Type', (a) => typeLabel(a.type)],
  ['Status', (a) => stageLabel(a.status)], ['Outcome', (a) => outcomeLabel(a.outcome)],
  ['Applied on', (a) => a.appliedOn], ['Next date', (a) => a.nextOn], ['Next step', (a) => a.nextLabel],
  ['Location', (a) => a.location], ['Salary', (a) => a.salary], ['Source', (a) => a.source],
  ['Contact', (a) => a.contact], ['Resume', (a) => a.resume], ['Link', (a) => a.link], ['Company website', (a) => a.website], ['Notes', (a) => a.notes],
]

const cell = (v: string) => {
  // A leading ' stops spreadsheet apps from running text as a formula.
  const s = /^[=+\-@\t\r]/.test(v) ? "'" + v : v
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export const toCsv = (apps: Application[]) =>
  [COLUMNS.map((c) => c[0]), ...apps.map((a) => COLUMNS.map((c) => cell(c[1](a))))].map((r) => r.join(',')).join('\r\n')

export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '')
  const firstLine = src.split(/\r?\n/, 1)[0]
  const sep = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0]
  const rows: string[][] = []
  let row: string[] = []
  let cur = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cur += '"'; i++ }
      else if (c === '"') quoted = false
      else cur += c
    } else if (c === '"' && !cur) quoted = true
    else if (c === sep) { row.push(cur); cur = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cur); rows.push(row); row = []; cur = ''
    } else cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows.filter((r) => r.some((x) => x.trim()))
}

// First match wins, so exact names come before loose ones.
const HEADERS: [keyof Application, RegExp][] = [
  ['nextOn', /^(next date|deadline|due|interview date|follow.?up( date)?)/],
  ['nextLabel', /^next (step|action)/],
  ['appliedOn', /^(applied( on)?|date( applied)?|application date|applied date)$/],
  ['outcome', /^outcome/],
  ['status', /(status|stage)/],
  ['website', /^(company|employer) (website|site|url|domain)/],
  ['company', /(company|employer|organi[sz]ation)/],
  ['link', /(link|url|website)/],
  ['type', /type/],
  ['role', /(role|position|title|^job$)/],
  ['location', /(location|city)/],
  ['salary', /(salary|pay|stipend|compensation|ctc)/],
  ['source', /(source|platform|portal|via)/],
  ['contact', /(contact|recruiter|referr)/],
  ['resume', /(resume|résumé|cv)/],
  ['notes', /(note|comment|remark)/],
]

function readStatus(s: string): [Status, Outcome] {
  const v = s.toLowerCase()
  if (/(no reply|no response|ghost)/.test(v)) return ['closed', 'no_reply']
  if (/withdr/.test(v)) return ['closed', 'withdrew']
  if (/(reject|declin|not selected|closed)/.test(v)) return ['closed', 'rejected']
  if (/(offer|accepted|hired|^selected)/.test(v)) return ['offer', '']
  if (/interview|screen/.test(v)) return ['interview', '']
  if (/(assess|test|\boa\b|challenge|assignment)/.test(v)) return ['assessment', '']
  if (/(saved|wish|to apply|to-apply|bookmark|not applied|interested)/.test(v)) return ['saved', '']
  return ['applied', '']
}

function readType(s: string): JobType {
  const v = s.toLowerCase()
  if (/intern/.test(v)) return 'internship'
  if (/part/.test(v)) return 'part-time'
  if (/(contract|freelance|temp)/.test(v)) return 'contract'
  return 'full-time'
}

export type DateOrder = 'dmy' | 'mdy'
/** 03/04/2026 is ambiguous; look for any value in the column that settles it. */
export function guessOrder(values: string[]): DateOrder | null {
  let dmy = false
  let mdy = false
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{2,4}/)
    if (m && +m[1] > 12) dmy = true
    if (m && +m[2] > 12) mdy = true
  }
  return dmy === mdy ? null : dmy ? 'dmy' : 'mdy'
}

export function readDate(raw: string, order: DateOrder): string {
  const s = raw.trim()
  const pad = (n: string) => n.padStart(2, '0')
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/)
  if (m) { const d = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; return isValidDate(d) ? d : '' }
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/)
  if (m) {
    const [day, month] = order === 'dmy' ? [m[1], m[2]] : [m[2], m[1]]
    const d = `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(month)}-${pad(day)}`
    return isValidDate(d) ? d : ''
  }
  if (/[a-z]/i.test(s) && /\d{4}/.test(s)) { const d = new Date(s); return isNaN(+d) ? '' : isoDate(d) }
  return ''
}

const localeOrder = (): DateOrder =>
  new Intl.DateTimeFormat(undefined).formatToParts(new Date()).find((p) => p.type === 'day' || p.type === 'month')?.type === 'month' ? 'mdy' : 'dmy'

export function fromCsv(text: string): { apps: Application[]; unreadDates: number } {
  const [head, ...rows] = parseCsv(text)
  if (!head) return { apps: [], unreadDates: 0 }
  const used = new Set<string>()
  const keys = head.map((h) => {
    const hit = HEADERS.find(([k, re]) => !used.has(k) && re.test(h.trim().toLowerCase()))?.[0]
    if (hit) used.add(hit)
    return hit
  })
  if (!used.has('company') && !used.has('role')) return { apps: [], unreadDates: 0 }
  const dateCols = keys.flatMap((k, i) => (k === 'appliedOn' || k === 'nextOn' ? [i] : []))
  const order = guessOrder(rows.flatMap((r) => dateCols.map((i) => r[i] ?? ''))) ?? localeOrder()
  let unreadDates = 0
  const base = Date.now()
  const apps = rows.flatMap((r, n) => {
    const v: Record<string, string> = {}
    keys.forEach((k, i) => { if (k) v[k] = (r[i] ?? '').trim().replace(/^'(?=[=+\-@])/, '') })
    if (!v.company && !v.role) return []
    const date = (s = '') => { const d = readDate(s, order); if (s && !d) unreadDates++; return d }
    const [status, outcome] = readStatus(`${v.status ?? ''} ${v.outcome ?? ''}`.trim())
    const fresh = newApplication({ status })
    return [normalize({
      ...fresh, ...v, status, outcome, type: readType(v.type || v.role || ''),
      appliedOn: date(v.appliedOn), nextOn: date(v.nextOn), order: base - n, createdAt: base,
    }, fresh.id)]
  })
  return { apps, unreadDates }
}
