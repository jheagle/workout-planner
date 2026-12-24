import { entryToWorkout } from '../../../../core/src/logging/entryToWorkout'
import type { LoggedEntry, SavedEntry } from '../../../../core/src/logging/types'
import { keepStorage } from '../store/keepStorage'
import { userStore } from '../store/userStore'
import { readEntries } from './readEntries'

/**
 * Save one logged line on this device, encrypted. It needs no connection.
 * @param entry - What was done.
 * @returns The entry with its new _id, to change or remove it later, and the time it was saved.
 */
export const saveEntry = async (entry: LoggedEntry): Promise<SavedEntry> => {
  const saved = { ...entry, _id: crypto.randomUUID(), saved_at: new Date().toISOString(), order: 0 }
  await (await userStore()).save(now => {
    saved.order = (readEntries(now).at(-1)?.order ?? 0) + 1
    return [{ table: 'workouts', put: entryToWorkout(saved) }]
  })
  keepStorage()
  return saved
}
