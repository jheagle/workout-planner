import type { Change } from '../../../../core/src/changes/types'
import { requestResult } from '../entries/requestResult'
import { labels } from './labels'
import { seal } from './seal'
import { withStore } from './withStore'
import type { StoredChange, StoredDevice, Unlocked } from './types'

/**
 * Encrypt and store this device's next changes, all or none.
 * @param changes - The changes, in order.
 * @throws When the data was deleted since it was opened, or the browser can't store it.
 * @returns False when another tab has saved something since: nothing is stored, and the changes have to be made again.
 */
export const writeChanges = async ({ key }: Unlocked, changes: readonly Change[]): Promise<boolean> => {
  const [first, last] = [changes[0], changes.at(-1)]
  if (!first || !last) return true
  const sealed = await Promise.all(changes.map(async (change): Promise<StoredChange> => {
    const { device, number } = change
    return { device, number, ...await seal(key, labels.change(change), change) }
  }))
  return withStore('readwrite', async transaction => {
    const devices = transaction.objectStore('device')
    const stored = await requestResult(devices.get('this') as IDBRequest<StoredDevice | undefined>)
    // Another tab deleted everything, or turned sync on (startSync). What this one writes wouldn't fit there
    if (stored?.device !== first.device) throw new Error('The data on this device was deleted or moved to a new log. Load the page again')
    if (stored.last !== first.number - 1) return false
    const store = transaction.objectStore('changes')
    await Promise.all([
      ...sealed.map(change => requestResult(store.add(change))),
      requestResult(devices.put({ ...stored, last: last.number }, 'this'))
    ])
    return true
  })
}
