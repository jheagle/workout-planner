import type { WorkoutId } from '../../../../core/src/records/types'
import { userStore } from '../store/userStore'

/**
 * Remove an entry saved on this device. One that's already gone is fine.
 * @param id - The entry's _id.
 */
export const removeEntry = async (id: WorkoutId): Promise<void> => {
  await (await userStore()).save(now =>
    now.read('workouts').some(({ _id }) => _id === id) ? [{ table: 'workouts', remove: id }] : [])
}
