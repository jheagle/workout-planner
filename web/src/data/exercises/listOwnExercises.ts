import type { Exercise } from '../../../../core/src/records/types'
import { userStore } from '../store/userStore'

/** The exercises the user added on this device. */
export const listOwnExercises = async (): Promise<Exercise[]> => (await userStore()).read('exercises') as Exercise[]
