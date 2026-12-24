import { entryToWorkout } from '../../../../core/src/logging/entryToWorkout'
import type { SavedEntry } from '../../../../core/src/logging/types'
import type { UserStore } from '../store/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * Move entries saved before there was an encrypted store into it. They're removed from the old place only once they're
 * stored in the new one, so stopping halfway loses nothing.
 */
export const moveOldEntries = async (store: UserStore): Promise<void> => {
  const old = await withEntries('readonly', entries => requestResult(entries.getAll() as IDBRequest<SavedEntry[]>))
  if (old.length === 0) return
  // One already moved may have been changed or removed since: leave it
  await store.save(now => old.filter(({ _id }) => !now.knows('workouts', _id))
    .map(entry => ({ table: 'workouts', put: entryToWorkout(entry) })))
  await withEntries('readwrite', entries => Promise.all(old.map(({ order }) => requestResult(entries.delete(order)))))
}
