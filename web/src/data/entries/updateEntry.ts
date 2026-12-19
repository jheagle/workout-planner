import type { LoggedEntry, SavedEntry } from '../../../../core/src/logging/types'
import type { WorkoutId } from '../../../../core/src/records/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * Replace an entry saved on this device. It keeps its _id and its place in the list.
 * @param id - The entry's _id.
 * @param entry - The whole entry as it should be now: a field left out is gone.
 * @returns The entry as it is now.
 * @throws When there's no entry with that _id.
 */
export const updateEntry = (id: WorkoutId, entry: LoggedEntry): Promise<SavedEntry> => withEntries('readwrite', async store => {
  const order = await requestResult(store.index('_id').getKey(id)) as number | undefined
  if (order === undefined) throw new Error(`No saved entry ${id}`)
  const updated = { ...entry, _id: id, order }
  await requestResult(store.put(updated))
  return updated
})
