import type { SavedEntry } from '../../../../core/src/logging/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * Every entry saved on this device, from any day.
 * @returns The entries in the order they were saved.
 */
export const listAllEntries = (): Promise<SavedEntry[]> =>
  withEntries('readonly', store => requestResult(store.getAll() as IDBRequest<SavedEntry[]>))
