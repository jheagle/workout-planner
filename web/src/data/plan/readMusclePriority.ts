import type { MusclePriorityStat, Workout } from '../../../../core/src/records/types'
import { musclePriority } from '../../../../core/src/rules/musclePriority'
import { withMuscles } from '../../../../core/src/rules/withMuscles'
import { withOwnMuscles } from '../exercises/withOwnMuscles'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'

/**
 * How much each muscle needs training now, the most first, from the user's workouts on this device.
 * @param today - Only its date counts.
 * @returns None when nothing was ever logged: then every muscle would look the same.
 * @throws When the exercises or the user's data can't be read.
 */
export const readMusclePriority = async (today: Date): Promise<MusclePriorityStat[]> => {
  const [{ muscles, exerciseMuscle }, store] = await Promise.all([fetchSharedData(), userStore()])
  const workouts = store.read('workouts') as Workout[]
  return workouts.length === 0 ? [] : musclePriority(muscles, withMuscles(workouts, withOwnMuscles(exerciseMuscle, store)), today)
}
