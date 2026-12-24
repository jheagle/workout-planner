import { localDate } from '../../../core/src/dates/localDate'
import { exportBackup } from '../data/backup/exportBackup'
import { saveLastBackup } from '../data/backup/lastBackup'
import { downloadText } from './downloadText'

/**
 * Save everything on this device as a backup file, and remember the day.
 * @throws When the data can't be read.
 */
export const saveBackupFile = async (): Promise<void> => {
  const today = localDate()
  downloadText(`workouts-backup-${today}.json`, 'application/json', await exportBackup())
  saveLastBackup(today)
}
