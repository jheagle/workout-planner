import { workoutTypes } from '../records/workoutTypes.ts'
import { ENTRIES_VERSION } from './entriesToText.ts'
import type { CopiedEntries, OwnExercise, SavedEntry } from './types.ts'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

const isCount = (value: unknown): boolean => value === undefined || (Number.isInteger(value) && Number(value) >= 0)

const isWorkoutType = (value: unknown): boolean => workoutTypes.some(type => type === value)

const isWeight = (value: unknown): boolean => value === null ||
  (isRecord(value) && typeof value.amount === 'number' && (value.unit === 'kg' || value.unit === 'lbs'))

const isSavedEntry = (value: unknown): value is SavedEntry =>
  isRecord(value) &&
  typeof value._id === 'string' &&
  typeof value.exercise_id === 'string' &&
  (value.instead_of === undefined || typeof value.instead_of === 'string') &&
  typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.date) &&
  isWorkoutType(value.type) &&
  typeof value.saved_at === 'string' && !Number.isNaN(Date.parse(value.saved_at)) &&
  Number.isInteger(value.order) &&
  isCount(value.sets) && isCount(value.reps) && isCount(value.seconds) && isCount(value.rir) &&
  isWeight(value.weight)

const isMuscle = (value: unknown): boolean =>
  isRecord(value) && typeof value._id === 'string' && typeof value.rank === 'number' && value.rank > 0 && value.rank <= 100

const isOwnExercise = (value: unknown): value is OwnExercise =>
  isRecord(value) && typeof value._id === 'string' && typeof value.name === 'string' && value.name.trim() !== '' &&
  (value.muscles === undefined || (Array.isArray(value.muscles) && value.muscles.every(isMuscle)))

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text)
  } catch {
    throw new Error("This isn't the whole text copied from the app: copy it again")
  }
}

/**
 * Read the entries back from the text copied off the phone. It's all or nothing: a damaged text gives no entries.
 * @param text - What entriesToText wrote; spaces around it are fine.
 * @returns The entries, and the exercises in them that the user added.
 * @throws When the text is cut off, isn't from the app, or holds an entry that can't be right.
 */
export const textToEntries = (text: string): CopiedEntries => {
  const copied = parse(text.trim())
  if (!isRecord(copied) || !Array.isArray(copied.entries)) throw new Error("This text isn't from the workout planner")
  if (copied.workoutPlanner !== ENTRIES_VERSION) throw new Error(`Can't read version ${String(copied.workoutPlanner)} of the copied text`)
  const { exercises = [] } = copied
  if (!Array.isArray(exercises) || !exercises.every(isOwnExercise)) throw new Error("The exercises in this text can't be read")
  const entries = copied.entries.map((entry: unknown, index) => {
    if (!isSavedEntry(entry)) throw new Error(`Entry ${String(index + 1)} can't be read: ${JSON.stringify(entry)}`)
    return entry
  })
  return { entries, exercises }
}
