import { readDevice } from '../store/readDevice'
import { withStore } from '../store/withStore'

/** Whether something was saved here that the account's server doesn't have yet: then this device has the only copy. */
export const hasUnsentChanges = async (): Promise<boolean> => {
  const device = await withStore('readonly', readDevice)
  return device !== undefined && device.last > (device.sync?.sent ?? 0)
}
