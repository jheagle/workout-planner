import { replay } from './replay.ts'
import type { Change, LogState } from './types.ts'

/**
 * Add one change to the log, from this device or another. For many at once, use replay: it copies the log only once.
 * @param state - The log so far. It isn't changed.
 * @param change - The device's next change.
 * @returns The log with the change in it.
 * @throws When the change doesn't follow the device's last one, or a newer version of the app wrote it.
 */
export const addChange = (state: LogState, change: Change): Promise<LogState> => replay([change], state)
