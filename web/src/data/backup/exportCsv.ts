import { workoutsToCsv } from '../../../../core/src/backup/workoutsToCsv'
import type { Workout } from '../../../../core/src/records/types'
import { fetchLoggingExercises } from '../exercises/fetchLoggingExercises'
import { userStore } from '../store/userStore'

/** The workouts on this device as the text of a spreadsheet file, with the exercises' names. */
export const exportCsv = async (): Promise<string> => {
  const [store, exercises] = await Promise.all([userStore(), fetchLoggingExercises()])
  return workoutsToCsv(store.read('workouts') as Workout[], new Map(exercises.map(({ _id, name }) => [_id, name])))
}
