import { BackupProblem } from '../../../core/src/backup/BackupProblem'
import { t } from '../text/t'

/**
 * Why a backup couldn't be made or put back, in words. An error from the browser keeps its own.
 * @param error - What was thrown.
 */
export const backupProblemText = (error: unknown): string => {
  if (error instanceof BackupProblem) {
    const { table = '', record = 0 } = error.place
    return t(`backup.problem.${error.problem}`, { app: t('app.name'), table, record: String(record) })
  }
  return error instanceof Error ? error.message : ''
}
