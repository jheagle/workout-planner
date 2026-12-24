import { FORMAT } from './types.ts'
import type { LogState, Snapshot } from './types.ts'

/**
 * The log a snapshot was taken of. Replay the changes made since on top of it.
 * @throws When a newer version of the app took it.
 */
export const readSnapshot = (snapshot: Snapshot): LogState => {
  if ((snapshot.format as number) !== FORMAT) throw new Error(`Update the app: this snapshot has format ${String(snapshot.format)}`)
  return {
    heads: new Map(snapshot.heads.map(({ device, number, hash }) => [device, { number, hash }])),
    time: snapshot.time,
    tables: new Map(snapshot.tables.map(({ table, versions }) =>
      [table, new Map(versions.map(({ _id, time, device, row }) => [_id, { time, device, row }]))]))
  }
}
