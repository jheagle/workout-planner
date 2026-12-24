import { workoutsToCsv } from '../../../../core/src/backup/workoutsToCsv'
import type { Workout } from '../../../../core/src/records/types'
import { withOwnExercises } from '../exercises/withOwnExercises'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'

/** The workouts on this device as the text of a spreadsheet file, with the exercises' names. */
export const exportCsv = async (): Promise<string> => {
  const [store, { exercises }] = await Promise.all([userStore(), fetchSharedData()])
  return workoutsToCsv(store.read('workouts') as Workout[], new Map(withOwnExercises(exercises, store).map(({ _id, name }) => [_id, name])))
}
