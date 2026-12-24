import type { DateString } from '../../../../core/src/dates/types'
import { loggingExercises } from '../../../../core/src/logging/loggingExercises'
import type { LoggingExercise } from '../../../../core/src/logging/types'
import type { Workout } from '../../../../core/src/records/types'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'
import { withOwnExercises } from './withOwnExercises'

/**
 * Every exercise in name order, the user's own too, each with the user's last session before a day.
 * @param today - Workouts from this day on aren't a last session yet.
 * @throws When the exercises or the user's data can't be read.
 */
export const readLoggingExercises = async (today: DateString): Promise<LoggingExercise[]> => {
  const [{ exercises, exerciseMuscle }, store] = await Promise.all([fetchSharedData(), userStore()])
  return loggingExercises(withOwnExercises(exercises, store), (store.read('workouts') as Workout[]).filter(({ date }) => date && date < today), exerciseMuscle)
}
