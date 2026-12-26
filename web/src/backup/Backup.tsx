import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { daysBetween } from '../../../core/src/progress/daysBetween'
import { localDate } from '../../../core/src/dates/localDate'
import { exportCsv } from '../data/backup/exportCsv'
import { importBackup } from '../data/backup/importBackup'
import { readLastBackup } from '../data/backup/lastBackup'
import { backupProblemText } from './backupProblemText'
import { downloadText } from './downloadText'
import { t } from '../text/t'
import { saveBackupFile } from './saveBackupFile'

/** After this long, it's time for a new one. */
const REMIND_AFTER_DAYS = 14

/** Save everything on this phone to a file, and put it back. Until there's sync, it's the only copy. */
export default function Backup({ onRestored }: { onRestored: () => void }): ReactNode {
  const fileId = useId()
  const last = readLastBackup()
  const [message, setMessage] = useState('')
  const [problem, setProblem] = useState('')
  const today = localDate()
  const isDue = !last || daysBetween(last, today) >= REMIND_AFTER_DAYS

  const attempt = async (work: () => Promise<string>, failed: (reason: string) => string): Promise<void> => {
    setMessage('')
    setProblem('')
    try {
      setMessage(await work())
    } catch (error) {
      setProblem(failed(backupProblemText(error)).trim())
    }
  }

  const save = (): Promise<void> => attempt(async () => {
    await saveBackupFile()
    return t('backup.saved')
  }, reason => t('backup.saveFailed', { reason }))

  const saveCsv = (): Promise<void> => attempt(async () => {
    // The mark in front tells Excel it's UTF-8, or it garbles names with accents or in Chinese
    downloadText(`workouts-spreadsheet-${today}.csv`, 'text/csv', `\uFEFF${await exportCsv()}`)
    return t('backup.savedCsv')
  }, reason => t('backup.saveCsvFailed', { reason }))

  const restore = (file: File): Promise<void> => attempt(async () => {
    const { added, already } = await importBackup(await file.text())
    if (added === 0) return t('backup.nothingNew', { count: already })
    onRestored()
    return t('backup.restored', { count: added })
  }, reason => t('backup.restoreFailed', { file: file.name, size: file.size, reason }))

  return <section aria-labelledby={`${fileId}-heading`} className="card flex flex-col gap-4">
    <h2 id={`${fileId}-heading`} className="text-lg font-semibold">{t('backup.title')}</h2>
    <p>
      {t('backup.about')}{' '}
      {last ? t('backup.last', { date: last }) : t('backup.none')}{isDue && <strong> {t('backup.due')}</strong>}
    </p>
    <button type="button" className="button-main" onClick={() => { void save() }}>{t('backup.save')}</button>
    <button type="button" className="button-tint" onClick={() => { void saveCsv() }}>{t('backup.saveCsv')}</button>
    <p className="text-sm text-muted">{t('backup.warning')}</p>
    <div className="border-t border-rule pt-4">
      <label htmlFor={fileId} className="field-label">{t('backup.restore')}</label>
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
    <p role="status" className="empty:-mt-4">{message}</p>
    <p role="alert" className="font-semibold empty:-mt-4">{problem}</p>
  </section>
}
