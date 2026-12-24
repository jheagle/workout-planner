import type { Workout } from '../records/types.ts'
import type { NumericString } from '../utilities/types.ts'
import type { SavedEntry } from './types.ts'

/** An entry as a workouts record, the shape the whole history has. */
export const entryToWorkout = ({ weight, ...entry }: SavedEntry): Workout =>
  ({ ...entry, ...(weight ? { weight: String(weight.amount) as NumericString, unit: weight.unit } : {}) })
