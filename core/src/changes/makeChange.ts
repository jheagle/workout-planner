import type { UUID } from '../records/types.ts'
import { FORMAT } from './types.ts'
import type { Change, Edit, LogState } from './types.ts'

/**
 * The next change on a device. Add it with addChange. Nothing is stored here.
 * @param state - The log as the device knows it now.
 * @param device - This device's id. Two devices must never share one: data restored on a new device gets a new id.
 * @param edit - What to change.
 * @param now - The time, in milliseconds since 1970.
 */
export const makeChange = (state: LogState, device: UUID, edit: Edit, now: number): Change => {
  const head = state.heads.get(device)
  return {
    ...edit,
    format: FORMAT,
    device,
    number: (head?.number ?? 0) + 1,
    previous: head?.hash ?? null,
    time: Math.max(now, state.time + 1)
  }
}
