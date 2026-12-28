import { requestResult } from '../entries/requestResult'
import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'

/**
 * This device's data doesn't belong to an account any more, since that was deleted. All of it stays here, and can go to
 * another account later.
 */
export const leaveAccount = (): Promise<void> => withStore('readwrite', async transaction => {
  const stored = await readDevice(transaction)
  if (!stored) return
  // Without its place in the old account's list. The next one gets everything from the start (startSync)
  const { account, sync, ...rest } = stored
  if (account || sync) await requestResult(transaction.objectStore('device').put(rest, 'this'))
})
