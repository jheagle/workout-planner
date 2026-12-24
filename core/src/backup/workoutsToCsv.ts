import type { ExerciseId, Workout } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'

const COLUMNS = ['date', 'type', 'exercise', 'sets', 'reps', 'seconds', 'weight', 'unit', 'note', 'saved_at']

const cell = (value: string | number | undefined): string => {
  if (typeof value === 'number') return String(value)
  // A spreadsheet runs text that starts like a formula. A quote in front keeps it text
  const text = /^[=+\-@\t\r]/.test(value ?? '') ? `'${value ?? ''}` : value ?? ''
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/**
 * Workouts as a table for a spreadsheet, oldest first. It's for reading: only the JSON backup can be put back.
 * @param workouts - The workouts.
 * @param names - Exercise names by _id.
 */
export const workoutsToCsv = (workouts: readonly Workout[], names: ReadonlyMap<ExerciseId, string>): string => {
  const ordered = workouts.toSorted((a, b) => (a.date ?? '').localeCompare(b.date ?? '') || (a.order ?? 0) - (b.order ?? 0))
  const rows = ordered.map(workout => {
    const { date, type = 'strength', exercise_id, sets, reps, seconds, note, saved_at } = workout
    const weight = workoutWeight(workout)
    return [date, type, names.get(exercise_id) ?? exercise_id, sets, reps, seconds, weight?.amount, weight?.unit, note, saved_at].map(cell)
  })
  return [COLUMNS, ...rows].map(row => `${row.join(',')}\r\n`).join('')
}
