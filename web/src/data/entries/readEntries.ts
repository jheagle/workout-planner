import { workoutToEntry } from '../../../../core/src/logging/workoutToEntry'
import type { SavedEntry } from '../../../../core/src/logging/types'
import type { Workout } from '../../../../core/src/records/types'
import type { StoreView } from '../store/types'

/** Every entry in the user's data, in the order they were saved. */
export const readEntries = (store: StoreView): SavedEntry[] => (store.read('workouts') as Workout[])
  .flatMap(workout => workoutToEntry(workout) ?? [])
  .sort((a, b) => a.order - b.order)
