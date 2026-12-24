import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { summarizeData } from '../data/store/summarizeData'
import type { TableSummary } from '../data/store/summarizeData'
import DeleteDialog from './DeleteDialog'

/** One and more of each. A table this app doesn't know, from a newer version's backup, is an "other record". */
const NAMES: Record<string, readonly [string, string]> = {
  workouts: ['logged line', 'logged lines'],
  exercises: ['exercise you added', 'exercises you added'],
  body_weights: ['weigh-in', 'weigh-ins'],
  activities: ['other activity', 'other activities'],
  plans: ['plan', 'plans'],
  planned_workouts: ['planned exercise', 'planned exercises'],
  machine_changes: ['machine change', 'machine changes']
}

const describe = ({ table, count, from, to }: TableSummary): string => {
  const [one, many] = NAMES[table] ?? ['other record', 'other records']
  const days = from && to ? (from === to ? `, ${from}` : `, ${from} to ${to}`) : ''
  return `${count.toLocaleString()} ${count === 1 ? one : many}${days}`
}

type YourDataProps = {
  /** A new number reads the data again, after it changed. */
  version: number,
  onBackup: () => void,
  onDeleted: () => void
}

/** What's stored on this phone, and the way to delete it all. */
export default function YourData({ version, onBackup, onDeleted }: YourDataProps): ReactNode {
  const id = useId()
  const [tables, setTables] = useState<TableSummary[]>()
  const [failed, setFailed] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)

  useEffect(() => {
    let isMounted = true
    summarizeData().then(
      found => { if (isMounted) setTables(found) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [version])

  return <>
    <section aria-labelledby={`${id}-data`} className="grid gap-2">
      <h2 id={`${id}-data`} className="text-xl font-semibold">Stored on this phone</h2>
      {failed && <p>Couldn't read your data.</p>}
      {tables?.length === 0 && <p>Nothing yet.</p>}
      {tables && tables.length > 0 && <ul>{tables.map(table => <li key={table.table}>{describe(table)}</li>)}</ul>}
    </section>
    <section aria-labelledby={`${id}-danger`} className="grid justify-items-start gap-4 rounded-lg border-2 border-red-700 p-4">
      <h2 id={`${id}-danger`} className="text-xl font-semibold text-red-700">Danger zone</h2>
      <p>Delete everything you have on this phone and start over. Save a backup first.</p>
      <button type="button" className="border-red-700 font-semibold text-red-700" onClick={() => { setIsDeleting(true) }}>Delete all my data</button>
    </section>
    {isDeleting && <DeleteDialog onClose={() => { setIsDeleting(false) }} onBackup={onBackup} onDeleted={onDeleted} />}
  </>
}
