import { findKeyState } from '../key/findKeyState'
import { keyServer } from '../key/keyServer'
import { readDevice } from '../store/readDevice'
import { userStore } from '../store/userStore'
import { withStore } from '../store/withStore'
import { syncServer } from './syncServer'

/** Whether this device has an account's key, so there's something to sync with. Asks the server nothing. */
export const hasAccountKey = async (): Promise<boolean> => Boolean((await withStore('readonly', readDevice))?.account)

/**
 * Sync this device with its account.
 * @param address - The sync server (serverAddress).
 * @param onNews - Called when the data here changed, also when the rest fails after it.
 * @returns False when someone else's account is signed in: then nothing is sent or received.
 */
export const syncAccount = async (address: string, onNews: () => void): Promise<boolean> => {
  // Each time, since another tab may have signed in to another account
  if (await findKeyState(keyServer(address)) !== 'ready') return false
  await (await userStore()).sync(syncServer(address), onNews)
  return true
}
