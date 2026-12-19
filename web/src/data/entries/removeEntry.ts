import type { WorkoutId } from '../../../../core/src/records/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * Remove an entry saved on this device. One that's already gone is fine.
 * @param id - The entry's _id.
 */
export const removeEntry = (id: WorkoutId): Promise<void> => withEntries('readwrite', async store => {
  const order = await requestResult(store.index('_id').getKey(id))
  if (order !== undefined) await requestResult(store.delete(order))
})
