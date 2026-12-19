import type { SavedEntry } from '../../../../core/src/logging/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * Remove entries from this device once they've been copied out. One added or changed since it was copied stays: the
 * copy doesn't have it.
 * @param copied - The entries as they were when they were copied.
 * @returns How many were removed.
 */
export const removeCopiedEntries = (copied: SavedEntry[]): Promise<number> => withEntries('readwrite', async store => {
  let removed = 0
  for (const entry of copied) {
    const saved = await requestResult(store.get(entry.order) as IDBRequest<SavedEntry | undefined>)
    if (JSON.stringify(saved) !== JSON.stringify(entry)) continue
    await requestResult(store.delete(entry.order))
    removed++
  }
  return removed
})
