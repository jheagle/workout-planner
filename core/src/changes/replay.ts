import { copyLog } from './copyLog.ts'
import { emptyLog } from './emptyLog.ts'
import { mergeChange } from './mergeChange.ts'
import type { Change, LogState } from './types.ts'

/**
 * Rebuild the data from its changes. The order they come in doesn't matter, and neither do doubles.
 * @param changes - Changes from any number of devices.
 * @param state - Where to start: a snapshot's state, or an empty log. It isn't changed.
 * @throws When a device's changes have a gap, or one was altered.
 */
export const replay = async (changes: readonly Change[], state: LogState = emptyLog()): Promise<LogState> => {
  const log = copyLog(state)
  // Each device's changes in their own order. Between devices the order makes no difference
  for (const change of [...changes].sort((a, b) => a.number - b.number)) {
    await mergeChange(log, change)
  }
  return log
}
