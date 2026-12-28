import { describe, expect, it } from 'vitest'
import { fromCsv, guessOrder, readDate, toCsv } from '../src/csv'
import { furthest, moveTo, needsFollowUp, newApplication, normalize, safeUrl } from '../src/model'
import { bySource, funnel, weekly } from '../src/stats'

const app = (p = {}) => newApplication({ company: 'Acme', role: 'Dev', ...p })
const step = (a: any, ...s: any[]) => s.reduce((x, st) => ({ ...x, ...moveTo(x, st) }), a)

describe('stages', () => {
  it('fills the applied date when leaving Saved', () => {
    expect(app().appliedOn).toBe('')
    expect(step(app(), 'applied').appliedOn).toMatch(/^\d{4}-/)
  })
  it('remembers the furthest stage after closing', () => expect(furthest(step(app(), 'applied', 'interview', 'closed'))).toBe('interview'))
  it('treats a backwards move as a correction', () => expect(furthest(step(app(), 'offer', 'applied', 'closed'))).toBe('applied'))
  it('flags quiet applications', () => {
    const a = app({ status: 'applied', appliedOn: '2026-03-01' })
    expect(needsFollowUp(a, '2026-03-14')).toBe(false)
    expect(needsFollowUp(a, '2026-03-15')).toBe(true)
    expect(needsFollowUp({ ...a, nextOn: '2026-04-01' }, '2026-03-20')).toBe(false)
  })
})

describe('stats', () => {
  it('counts rejection as a reply but silence not', () => {
    const rejected = step(app({ status: 'applied' }), 'closed')
    const apps = [app(), rejected, { ...rejected, outcome: 'no_reply' }, step(app(), 'offer')]
    expect(funnel(apps).map((x) => x.count)).toEqual([3, 2, 1, 1])
    expect(bySource(apps)).toEqual([{ label: 'Not recorded', sent: 3, replied: 2 }])
  })
  it('does not count saved jobs closed without applying', () => expect(funnel([{ ...step(app(), 'closed'), appliedOn: '' }])[0].count).toBe(0))
  it('buckets weeks from Monday', () => {
    const w = weekly([app({ appliedOn: '2026-12-28' }), app({ appliedOn: '2026-12-27' })], 2, '2026-12-30')
    expect(w).toEqual([{ from: '2026-12-21', count: 1 }, { from: '2026-12-28', count: 1 }])
  })
})

describe('csv', () => {
  it('round-trips awkward text', () => {
    const a = app({ status: 'interview', notes: 'Said "hi",\nthen left', salary: '=1+1', appliedOn: '2026-02-03', type: 'contract' })
    expect(toCsv([a])).toContain("'=1+1")
    expect(fromCsv(toCsv([a])).apps[0]).toMatchObject({ company: 'Acme', status: 'interview', notes: a.notes, salary: '=1+1', appliedOn: '2026-02-03', type: 'contract' })
  })
  it('round-trips outcomes', () => {
    const a = { ...step(app(), 'closed'), outcome: 'no_reply' }
    expect(fromCsv(toCsv([a])).apps[0].outcome).toBe('no_reply')
  })
  it('reads a typical spreadsheet', () => {
    const { apps } = fromCsv('Company Name;Job Title;Date Applied;Status;Portal\nBeta;SDE Intern;25/12/2026;Ghosted;LinkedIn')
    expect(apps[0]).toMatchObject({ company: 'Beta', role: 'SDE Intern', type: 'internship', appliedOn: '2026-12-25', status: 'closed', outcome: 'no_reply', source: 'LinkedIn' })
  })
  it('settles date order and reports unreadable dates', () => {
    expect(guessOrder(['03/04/2026', '13/04/2026'])).toBe('dmy')
    expect(guessOrder(['03/04/2026'])).toBeNull()
    expect(readDate('03/04/2026', 'mdy')).toBe('2026-03-04')
    expect(readDate('31/02/2026', 'dmy')).toBe('')
    expect(fromCsv('Company,Date applied\nA,soon').unreadDates).toBe(1)
  })
  it('refuses files with no company or role', () => expect(fromCsv('a,b\n1,2').apps).toEqual([]))
})

it('only allows web links', () => {
  expect(safeUrl('javascript:alert(1)')).toBeNull()
  expect(safeUrl('example.com/job')).toBe('https://example.com/job')
})
it('repairs malformed records', () => expect(normalize({ status: 'x', history: [null], appliedOn: 'zz' }, '1')).toMatchObject({ status: 'saved', appliedOn: '', company: '' }))
