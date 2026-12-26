import type { Row } from '../changes/types.ts'
import { parseDate } from '../dates/parseDate.ts'
import type { DateString } from '../dates/types.ts'
import { workoutTypes } from '../records/workoutTypes.ts'
import { BackupProblem } from './BackupProblem.ts'
import { BACKUP_VERSION, CSV_COLUMNS } from './types.ts'
import type { Tables } from './types.ts'

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isId = (value: unknown): boolean => typeof value === 'string' && UUID.test(value)
const isMissingOr = (is: (value: unknown) => boolean) => (value: unknown): boolean => value === undefined || is(value)
const isCount = isMissingOr(value => Number.isInteger(value) && Number(value) >= 0)
const isAmount = isMissingOr(value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) && Number.isFinite(Number(value)) && Number(value) >= 0)
/** One that exists: 30 February would stop every chart. */
const isDate = (value: unknown): boolean => typeof value === 'string' && parseDate(value as DateString) !== null
const isMuscle = (value: unknown): boolean => isRecord(value) && isId(value._id) && typeof value.rank === 'number' && value.rank >= 0 && value.rank <= 100

/** What the app reads from a workout, so a damaged one can't break a screen. */
const isWorkout = (row: Record<string, unknown>): boolean =>
  isId(row.exercise_id) &&
  isMissingOr(isId)(row.instead_of) &&
  isMissingOr(isDate)(row.date) &&
  isMissingOr(value => typeof value === 'string' && !Number.isNaN(Date.parse(value)))(row.saved_at) &&
  isMissingOr(value => workoutTypes.some(type => type === value))(row.type) &&
  isMissingOr(value => value === 'kg' || value === 'lbs')(row.unit) &&
  isCount(row.sets) && isCount(row.reps) && isCount(row.seconds) && isCount(row.rir) && isCount(row.order) && isAmount(row.weight)

const isUnit = (value: unknown): boolean => value === 'kg' || value === 'lbs'

/** What the app reads from each table's records. A table that isn't here is kept as it is. */
const CHECKS: Record<string, (row: Record<string, unknown>) => boolean> = {
  workouts: isWorkout,
  exercises: row => typeof row.name === 'string' && row.name.trim() !== '' &&
    isMissingOr(value => Array.isArray(value) && value.every(isMuscle))(row.muscles),
  body_weights: row => isDate(row.date) && isUnit(row.unit) && row.weight !== undefined && isAmount(row.weight),
  activities: row => isDate(row.date) && row.seconds !== undefined && isCount(row.seconds) && isCount(row.total_seconds),
  plans: row => typeof row.created === 'string' && typeof row.status === 'string',
  planned_workouts: row => isId(row.plan_id) && isId(row.exercise_id) && isDate(row.date) && typeof row.kind === 'string' &&
    [row.week, row.sets, row.reps, row.order].every(value => value !== undefined && isCount(value)) && isAmount(row.weight) && isMissingOr(isUnit)(row.unit),
  machine_changes: row => isId(row.exercise_id) && isDate(row.date)
}

const parse = (text: string): unknown => {
  if (text.trim() === '') throw new BackupProblem('empty')
  // Only the first columns: older spreadsheets don't have the later ones
  if (text.startsWith(CSV_COLUMNS.slice(0, 3).join(','))) throw new BackupProblem('spreadsheet')
  try {
    return JSON.parse(text)
  } catch {
    throw new BackupProblem('incomplete')
  }
}

/**
 * Read a backup file. It's all or nothing: a damaged file gives nothing.
 * @param text - What makeBackup wrote.
 * @throws BackupProblem when it isn't one, a newer app made it, or a record in it can't be right.
 */
export const readBackup = (text: string): Tables => {
  const backup = parse(text)
  if (!isRecord(backup) || typeof backup.workoutPlannerBackup !== 'number' || !isRecord(backup.tables)) {
    throw new BackupProblem('notBackup')
  }
  if (backup.workoutPlannerBackup > BACKUP_VERSION) throw new BackupProblem('newer')
  return Object.fromEntries(Object.entries(backup.tables).map(([table, rows]) => {
    if (!Array.isArray(rows)) throw new BackupProblem('notList', { table })
    rows.forEach((row: unknown, index) => {
      if (!isRecord(row) || !isId(row._id) || (Object.hasOwn(CHECKS, table) && !CHECKS[table]?.(row))) {
        throw new BackupProblem('record', { table, record: index + 1 })
      }
    })
    return [table, rows as Row[]]
  }))
}
