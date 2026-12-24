import { entryToWorkout } from '../../../../core/src/logging/entryToWorkout'
import type { LoggedEntry, SavedEntry } from '../../../../core/src/logging/types'
import type { WorkoutId } from '../../../../core/src/records/types'
import { userStore } from '../store/userStore'
import { readEntries } from './readEntries'

/**
 * Replace an entry saved on this device. It keeps its _id, its place in the list and the time it was first saved.
 * @param id - The entry's _id.
 * @param entry - The whole entry as it should be now: a field left out is gone.
 * @returns The entry as it is now.
 * @throws When there's no entry with that _id.
 */
export const updateEntry = async (id: WorkoutId, entry: LoggedEntry): Promise<SavedEntry> => {
  const updated = { ...entry, _id: id, order: 0, saved_at: '' }
  await (await userStore()).save(now => {
    const saved = readEntries(now).find(({ _id }) => _id === id)
    if (!saved) throw new Error(`No saved entry ${id}`)
    updated.order = saved.order
    updated.saved_at = saved.saved_at
    return [{ table: 'workouts', put: entryToWorkout(updated) }]
  })
  return updated
}
