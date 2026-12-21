import type { DateString } from '../../../../core/src/dates/types'
import type { SavedEntry } from '../../../../core/src/logging/types'
import { requestResult } from './requestResult'
import { withEntries } from './withEntries'

/**
 * One day's entries saved on this device.
 * @param date - The day.
 * @returns The entries in the order they were saved; none when nothing was logged that day.
 */
export const listEntries = (date: DateString): Promise<SavedEntry[]> =>
  withEntries('readonly', store => requestResult(store.index('date').getAll(date) as IDBRequest<SavedEntry[]>))
