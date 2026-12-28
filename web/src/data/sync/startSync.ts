import { readDevice } from '../store/readDevice'
import { rewriteLog } from '../store/rewriteLog'
import { unlock } from '../store/unlock'
import { withStore } from '../store/withStore'
import type { Unlocked } from '../store/types'

/** Each try fails only when another tab saved in between. */
const TRIES = 5

/**
 * Get this device's data ready for syncing. The server needs every change from the first, but old ones may be gone
 * (compact), so the data is written again as a new log, under a new device id. Does nothing the next time.
 * @returns The device's id and key from now on. A tab still using the old id has to load the page again.
 * @throws When it can't be stored. Then nothing has changed.
 */
export const startSync = async (unlocked: Unlocked): Promise<Unlocked> => {
  for (let tries = 0; tries < TRIES; tries++) {
    const before = await withStore('readonly', readDevice)
    // Another tab may have done it
    if (before?.sync) return unlock()
    const started = await rewriteLog(unlocked, unlocked.key, { sync: { sent: 0, place: 0 } })
    if (started) return started
  }
  throw new Error("Couldn't turn on sync: another tab keeps saving at the same time")
}
