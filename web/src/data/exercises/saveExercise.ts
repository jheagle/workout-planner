import type { Exercise } from '../../../../core/src/records/types'
import { keepStorage } from '../store/keepStorage'
import { userStore } from '../store/userStore'

/**
 * Add an exercise of the user's own on this device, encrypted. It needs no connection.
 * @param name - Its name, from readExerciseName.
 * @returns The exercise with its new _id.
 */
export const saveExercise = async (name: string): Promise<Exercise> => {
  const exercise: Exercise = { _id: crypto.randomUUID(), name, custom: true }
  await (await userStore()).save([{ table: 'exercises', put: exercise }])
  keepStorage()
  return exercise
}
