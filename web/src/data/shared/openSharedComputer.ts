import { signOut } from '../account/account'
import { deleteAllData } from '../store/deleteAllData'
import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'
import { askOtherTab, forgetTabKey, hasOtherTab, holdTabKey, readTabKey, wasSharedComputer } from './tabKey'
import type { TabKey } from './tabKey'

/** As long as the server's own (sync/src/sessions/lifetimes.ts): some browsers open yesterday's tabs again, with their key. */
const LASTS = 12 * 60 * 60 * 1000
const LONGEST_WAIT = 3000

const isFresh = ({ since }: TabKey): boolean => Math.abs(Date.now() - since) < LASTS

/**
 * Before the app opens on a shared computer: go on where this tab or another one was. When there's none, the last user has
 * closed the app, so sign them out and delete what they left.
 * @returns False when another tab has the app open but doesn't answer. Then nothing is deleted, and this one can't go on.
 */
export const openSharedComputer = async (): Promise<boolean> => {
  if (!wasSharedComputer()) return true
  const device = await withStore('readonly', readDevice)
  // It never got as far as sharing: the workouts here are kept in the usual way
  if (device?.lock) {
    forgetTabKey()
    return true
  }
  let key = readTabKey()
  if (!key || !isFresh(key)) {
    const isOpenElsewhere = await hasOtherTab()
    key = isOpenElsewhere ? await askOtherTab() : undefined
    if (isOpenElsewhere && !key) return false
  }
  if (key && isFresh(key)) {
    await holdTabKey(key)
    return true
  }
  await deleteAllData()
  // Closing the browser did this already, but closing only the tab didn't
  await Promise.race([signOut().catch(() => undefined), new Promise(resolve => { setTimeout(resolve, LONGEST_WAIT) })])
  return true
}
