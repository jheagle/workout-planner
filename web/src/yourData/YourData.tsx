import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { summarizeData } from '../data/store/summarizeData'
import type { TableSummary } from '../data/store/summarizeData'
import type { TextKey } from '../text/catalog'
import { t } from '../text/t'
import DeleteDialog from './DeleteDialog'

/** What each table holds. One this app doesn't know, from a newer version's backup, has "other records". */
const NAMES: Record<string, TextKey> = {
  workouts: 'data.workouts',
  exercises: 'data.exercises',
  body_weights: 'data.bodyWeights',
  activities: 'data.activities',
  plans: 'data.plans',
  planned_workouts: 'data.plannedWorkouts',
  machine_changes: 'data.machineChanges'
}

const describe = ({ table, count, from, to }: TableSummary): string => {
  const records = t(NAMES[table] ?? 'data.others', { count })
  if (!from || !to) return records
  return from === to ? t('data.onDay', { records, date: from }) : t('data.fromTo', { records, from, to })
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
      <h2 id={`${id}-data`} className="text-xl font-semibold">{t('data.title')}</h2>
      {failed && <p>{t('data.loadFailed')}</p>}
      {tables?.length === 0 && <p>{t('data.nothing')}</p>}
      {tables && tables.length > 0 && <ul>{tables.map(table => <li key={table.table}>{describe(table)}</li>)}</ul>}
    </section>
    <section aria-labelledby={`${id}-danger`} className="grid justify-items-start gap-4 rounded-lg border-2 border-red-700 p-4">
      <h2 id={`${id}-danger`} className="text-xl font-semibold text-red-700">{t('delete.zone')}</h2>
      <p>{t('delete.about')}</p>
      <button type="button" className="border-red-700 font-semibold text-red-700" onClick={() => { setIsDeleting(true) }}>{t('delete.open')}</button>
    </section>
    {isDeleting && <DeleteDialog onClose={() => { setIsDeleting(false) }} onBackup={onBackup} onDeleted={onDeleted} />}
  </>
}
