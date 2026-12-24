import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { daysBetween } from '../../../core/src/progress/daysBetween'
import { localDate } from '../../../core/src/dates/localDate'
import { exportBackup } from '../data/backup/exportBackup'
import { exportCsv } from '../data/backup/exportCsv'
import { importBackup } from '../data/backup/importBackup'
import { readLastBackup, saveLastBackup } from '../data/backup/lastBackup'
import { downloadText } from './downloadText'

/** After this long, it's time for a new one. */
const REMIND_AFTER_DAYS = 14

/** Save everything on this phone to a file, and put it back. Until there's sync, it's the only copy. */
export default function Backup({ onRestored }: { onRestored: () => void }): ReactNode {
  const fileId = useId()
  const [last, setLast] = useState(readLastBackup)
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const today = localDate()
  const isDue = !last || daysBetween(last, today) >= REMIND_AFTER_DAYS

  const attempt = async (work: () => Promise<string>, failed: string): Promise<void> => {
    setMessage('')
    setProblem('')
    try {
      setMessage(await work())
    } catch (error) {
      setProblem(`${failed} ${error instanceof Error ? error.message : ''}`.trim())
    }
  }

  const save = (): Promise<void> => attempt(async () => {
    downloadText(`workouts-backup-${today}.json`, 'application/json', await exportBackup())
    saveLastBackup(today)
    setLast(today)
    return 'Backup made. Keep the file somewhere other than this phone.'
  }, "Couldn't make the backup.")

  const saveCsv = (): Promise<void> => attempt(async () => {
    downloadText(`workouts-spreadsheet-${today}.csv`, 'text/csv', await exportCsv())
    return "Spreadsheet made. It's for reading: only a backup can be put back."
  }, "Couldn't make the spreadsheet.")

  const restore = (file: File): Promise<void> => attempt(async () => {
    const { added, already } = await importBackup(await file.text())
    if (added === 0) return `Nothing to put back: everything in this file (${String(already)}) is here already.`
    onRestored()
    return `Put back ${String(added)} ${added === 1 ? 'entry' : 'entries'}. Today's are in the list at the top. Older ones show as "Last time" when you pick the exercise.`
  }, `Nothing was changed. ${file.name}, ${String(file.size)} bytes:`)

  return <section aria-labelledby={`${fileId}-heading`} className="grid justify-items-start gap-4">
    <h2 id={`${fileId}-heading`} className="text-xl font-semibold">Backup</h2>
    <p>
      Your workouts are only on this phone. Clearing the browser's data or losing the phone loses them.{' '}
      {last ? `Last backup: ${last}.` : 'No backup made here yet.'}{isDue && <strong> Time to make one.</strong>}
    </p>
    <button type="button" onClick={() => { void save() }}>Save a backup</button>
    <button type="button" onClick={() => { void saveCsv() }}>Save as a spreadsheet (CSV)</button>
    <p>Anyone who has these files can read them.</p>
    <div>
      <label htmlFor={fileId}>Put back a backup (the .json file)</label>
      <input
        id={fileId}
        // No accept: a phone that doesn't know a .json file is JSON may leave it out of its list
        type="file"
        className="block w-full py-2"
        onChange={event => {
          const [file] = event.target.files ?? []
          // So the same file can be picked again
          if (file) void restore(file).finally(() => { event.target.value = '' })
        }}
      />
    </div>
    <p role="status">{message}</p>
    <p role="alert" className="font-semibold">{problem}</p>
  </section>
}
