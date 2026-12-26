import type { Row } from '../changes/types.ts'

/** The version of the backup file. It goes up when an older app couldn't read the new file. */
export const BACKUP_VERSION = 1

/** All the user's records, by table. */
export type Tables = Record<string, Row[]>

/** The spreadsheet's columns. */
export const CSV_COLUMNS = ['date', 'type', 'exercise', 'sets', 'reps', 'seconds', 'weight', 'unit', 'note', 'saved_at', 'reps_in_reserve']
