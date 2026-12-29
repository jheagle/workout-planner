import { requestResult } from '../entries/requestResult'
import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'
import { forgetTabKey, tabLock } from './tabKey'

/** Nobody signed in after all: this device keeps its own lock again, with whatever is on it. */
export const stopSharing = async (): Promise<void> => {
  const lock = tabLock()
  if (!lock) return
  await withStore('readwrite', async transaction => {
    const stored = await readDevice(transaction)
    if (stored) await requestResult(transaction.objectStore('device').put({ ...stored, lock }, 'this'))
  })
  forgetTabKey()
}
