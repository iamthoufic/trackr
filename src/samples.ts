import { addDays, isoDate, newApplication, type Application, type Status } from './model'

const SAMPLE = 'sample-'
export const isSample = (a: Application) => a.id.startsWith(SAMPLE)

/** Made-up companies, dated around today so every view has something to show. */
export function samples(): Application[] {
  const now = new Date()
  const day = (n: number) => isoDate(addDays(now, n))
  const at = (n: number) => addDays(now, n).getTime()
  const path = (...s: [Status, number][]) => s.map(([status, n]) => ({ status, at: at(n) }))
  const rows: Partial<Application>[] = [
    { role: 'Frontend Engineer Intern', company: 'Marlowe Labs', status: 'interview', location: 'Remote', source: 'LinkedIn', appliedOn: day(-24), nextOn: day(2), nextLabel: 'Technical round', history: path(['applied', -24], ['assessment', -15], ['interview', -4]) },
    { role: 'Data Analyst', company: 'Kestrel Health', type: 'full-time', status: 'applied', location: 'Bengaluru', source: 'Careers page', appliedOn: day(-19) },
    { role: 'Machine Learning Intern', company: 'Oriole', status: 'assessment', location: 'Chennai', source: 'Referral', appliedOn: day(-11), nextOn: day(1), nextLabel: 'Coding test due', history: path(['applied', -11], ['assessment', -3]) },
    { role: 'Product Design Intern', company: 'Fieldnote', status: 'saved', location: 'Hybrid', source: 'LinkedIn', nextOn: day(6), nextLabel: 'Applications close' },
    { role: 'Backend Developer', company: 'Tidewater', type: 'full-time', status: 'offer', location: 'Pune', source: 'Referral', appliedOn: day(-41), nextOn: day(5), nextLabel: 'Reply to offer', history: path(['applied', -41], ['interview', -22], ['offer', -2]) },
    { role: 'Software Engineer Intern', company: 'Northbeam', status: 'applied', location: 'Hyderabad', source: 'LinkedIn', appliedOn: day(-4) },
    { role: 'QA Contractor', company: 'Pinewheel', type: 'contract', status: 'closed', outcome: 'rejected', source: 'LinkedIn', appliedOn: day(-33), history: path(['applied', -33], ['closed', -20]) },
    { role: 'Cloud Support Intern', company: 'Harborline', status: 'closed', outcome: 'no_reply', source: 'Careers page', appliedOn: day(-52), history: path(['applied', -52], ['closed', -10]) },
  ]
  return rows.map((r, i) => ({ ...newApplication(r), id: `${SAMPLE}${i}`, order: Date.now() - i }))
}
