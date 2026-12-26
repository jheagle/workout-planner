import type { Workout } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'
import type { SavedEntry } from './types.ts'

/**
 * A workouts record as the entry it was logged as.
 * @returns Null for a record that wasn't logged on a phone: it has no date, or no time it was saved.
 */
export const workoutToEntry = (workout: Workout): SavedEntry | null => {
  const { _id, exercise_id, date, saved_at, order = 0, type = 'strength', instead_of, sets, reps, seconds, rir } = workout
  if (!date || !saved_at) return null
  return {
    _id,
    exercise_id,
    date,
    type,
    ...(instead_of === undefined ? {} : { instead_of }),
    ...(sets === undefined ? {} : { sets }),
    ...(reps === undefined ? {} : { reps }),
    ...(seconds === undefined ? {} : { seconds }),
    ...(rir === undefined ? {} : { rir }),
    weight: workoutWeight(workout),
    order,
    saved_at
  }
}
