import type { DateString } from '../../../../core/src/dates/types'
import type { PastWorkout } from '../../../../core/src/logging/pastWorkouts'
import { pastWorkouts } from '../../../../core/src/logging/pastWorkouts'
import type { ExerciseId, Workout } from '../../../../core/src/records/types'
import { withOwnExercises } from '../exercises/withOwnExercises'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'

export type PastWorkouts = { workouts: PastWorkout[], names: ReadonlyMap<ExerciseId, string> }

/**
 * The user's workouts from before today, the newest first, and the names of the exercises.
 * @throws When the exercises or the user's data can't be read.
 */
export const readPastWorkouts = async (today: DateString): Promise<PastWorkouts> => {
  const [{ exercises }, store] = await Promise.all([fetchSharedData(), userStore()])
  return {
    workouts: pastWorkouts(store.read('workouts') as Workout[], today),
    names: new Map(withOwnExercises(exercises, store).map(({ _id, name }) => [_id, name]))
  }
}
