import type { DateString } from '../../../../core/src/dates/types'
import type { SavedEntry } from '../../../../core/src/logging/types'
import { listAllEntries } from './listAllEntries'

/**
 * One day's entries saved on this device.
 * @param date - The day.
 * @returns The entries in the order they were saved; none when nothing was logged that day.
 */
export const listEntries = async (date: DateString): Promise<SavedEntry[]> =>
  (await listAllEntries()).filter(entry => entry.date === date)
