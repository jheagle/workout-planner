import { hashChange } from './hashChange.ts'
import { isNewer } from './isNewer.ts'
import { FORMAT } from './types.ts'
import type { UUID } from '../records/types.ts'
import type { OpenLog } from './copyLog.ts'
import type { Change, Version } from './types.ts'

/**
 * Put one change into an open log, in place. A change that is already in it is skipped.
 * @param log - The log so far.
 * @param change - The device's next change.
 * @throws When the change doesn't follow the device's last one (something is missing, moved or altered), or when a
 *   newer version of the app wrote it.
 */
export const mergeChange = async (log: OpenLog, change: Change): Promise<void> => {
  const { device, number, time, table } = change
  if ((change.format as number) !== FORMAT) {
    throw new Error(`Update the app: change ${String(number)} of device ${device} has format ${String(change.format)}`)
  }
  const head = log.heads.get(device)
  const last = head?.number ?? 0
  // From before the head: covered by the chain (or the snapshot) already
  if (number < last) return
  const hash = await hashChange(change)
  if (head && number === last) {
    if (hash !== head.hash) throw new Error(`Device ${device} has two different changes numbered ${String(number)}`)
    return
  }
  if (number !== last + 1) {
    throw new Error(`Device ${device} is missing change ${String(last + 1)}: the next one here is ${String(number)}`)
  }
  if (change.previous !== (head?.hash ?? null)) {
    throw new Error(`Change ${String(number)} of device ${device} doesn't follow the one before it: one of them was altered`)
  }

  const [_id, row] = 'put' in change ? [change.put._id, change.put] : [change.remove, null]
  const version = { time, device, row }
  const versions = log.tables.get(table) ?? new Map<UUID, Version>()
  const current = versions.get(_id)
  if (!current || isNewer(version, current)) versions.set(_id, version)
  log.tables.set(table, versions)
  log.heads.set(device, { number, hash })
  log.time = Math.max(log.time, time)
}
