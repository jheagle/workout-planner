import type { DateString } from '../../../../core/src/dates/types'

const LAST_BACKUP_KEY = 'lastBackup'

/** The day of the last backup made here; null when there was none, or the browser can't say. */
export const readLastBackup = (): DateString | null => {
  try {
    const stored = window.localStorage.getItem(LAST_BACKUP_KEY)
    return stored && /^\d{4}-\d{2}-\d{2}$/.test(stored) ? stored as DateString : null
  } catch {
    return null
  }
}

/** Remember the day a backup was made. Without it, the only loss is the date shown. */
export const saveLastBackup = (date: DateString): void => {
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, date)
  } catch {
    // Storage is turned off
  }
}
