import type { LoggedEntry, SavedEntry } from '../../../../core/src/logging/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * Save one logged line on this device. It needs no connection.
 * @param entry - What was done.
 * @returns The entry with its new _id, to change or remove it later, and the time it was saved.
 */
export const saveEntry = (entry: LoggedEntry): Promise<SavedEntry> => withEntries('readwrite', async store => {
  const added = { ...entry, _id: crypto.randomUUID(), saved_at: new Date().toISOString() }
  const order = await requestResult(store.add(added)) as number
  return { ...added, order }
})
