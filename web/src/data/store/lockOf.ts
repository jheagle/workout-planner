import { tabLock } from '../shared/tabKey'
import type { StoredDevice } from './types'

/**
 * What locks this device's data key: stored with it, or on a shared computer only in the open tabs.
 * @throws When it's a shared computer and this tab doesn't have it.
 */
export const lockOf = ({ lock }: Pick<StoredDevice, 'lock'>): CryptoKey => {
  const found = lock ?? tabLock()
  if (!found) throw new Error('The key to the data on this shared computer is gone. Load the page again')
  return found
}
