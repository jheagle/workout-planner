import type { UUID } from '../records/types.ts'
import { hashChange } from './hashChange.ts'
import { FORMAT } from './types.ts'
import type { Change, LogState } from './types.ts'

/**
 * The same data as a new log from its first change, as if one new device had written all of it. For when a log's oldest
 * changes are gone (a snapshot took their place) and somewhere else needs every one.
 * @param state - The log so far.
 * @param device - An id no device has used yet.
 * @returns One change for each record, removed ones too. Each keeps the time of its last edit, so an older edit made
 *   elsewhere still doesn't win.
 */
export const relog = async ({ tables }: LogState, device: UUID): Promise<Change[]> => {
  const versions = [...tables].flatMap(([table, records]) => [...records].map(([_id, version]) => ({ table, _id, ...version })))
  const changes: Change[] = []
  let previous: string | null = null
  for (const { table, _id, time, row } of versions.sort((a, b) => a.time - b.time)) {
    const change: Change = {
      ...row ? { table, put: row } : { table, remove: _id },
      format: FORMAT,
      device,
      number: changes.length + 1,
      previous,
      time
    }
    changes.push(change)
    previous = await hashChange(change)
  }
  return changes
}
