import { useMemo, useState } from 'react'
import { formatDate, relativeDay, STAGES, today, typeLabel, type Application, type Status } from '../model'
import { StageSelect } from './ui'
import { CompanyLogo } from './CompanyLogo'

const COLS = [
  { key: 'role', label: 'Role' }, { key: 'status', label: 'Stage' }, { key: 'type', label: 'Type' },
  { key: 'appliedOn', label: 'Applied' }, { key: 'nextOn', label: 'Next step' },
  { key: 'location', label: 'Location' }, { key: 'source', label: 'Source' },
] as const
type Key = (typeof COLS)[number]['key']

export function Table({ apps, onOpen, onMove }: { apps: Application[]; onOpen: (id: string) => void; onMove: (id: string, s: Status) => void }) {
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: 'appliedOn', dir: -1 })
  const rows = useMemo(() => {
    const val = (a: Application) => (sort.key === 'status' ? String(STAGES.findIndex((s) => s.id === a.status)) : a[sort.key])
    return [...apps].sort((a, b) => {
      const x = val(a), y = val(b)
      if (!x || !y) return x ? -1 : y ? 1 : 0 // blanks last either way
      return x.localeCompare(y, undefined, { sensitivity: 'base' }) * sort.dir
    })
  }, [apps, sort])
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="Applications table">
      <table>
        <thead><tr>{COLS.map((c) => (
          <th key={c.key} aria-sort={sort.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
            <button onClick={() => setSort({ key: c.key, dir: sort.key === c.key ? (-sort.dir as 1 | -1) : c.key.endsWith('On') ? -1 : 1 })}>
              {c.label}<span aria-hidden="true">{sort.key === c.key ? (sort.dir === 1 ? '↑' : '↓') : ''}</span>
            </button>
          </th>))}</tr></thead>
        <tbody>{rows.map((a) => (
          <tr key={a.id} onClick={(e) => { if (!(e.target as Element).closest('select,button')) onOpen(a.id) }}>
            <td><button className="row-open" onClick={() => onOpen(a.id)}><CompanyLogo app={a} /><span><strong>{a.role || 'Untitled role'}</strong><span>{a.company}</span></span></button></td>
            <td><StageSelect value={a.status} onChange={(s) => onMove(a.id, s)} label={`Stage for ${a.role || 'role'} at ${a.company || 'company'}`} /></td>
            <td>{typeLabel(a.type)}</td>
            <td>{formatDate(a.appliedOn)}</td>
            <td className={a.status !== 'closed' && a.nextOn && a.nextOn < today() ? 'late' : ''}>{a.nextOn && relativeDay(a.nextOn)}{a.nextLabel && <span className="sub">{a.nextLabel}</span>}</td>
            <td>{a.location}</td>
            <td>{a.source}</td>
          </tr>))}</tbody>
      </table>
    </div>
  )
}
