import { FORMAT } from './types.ts'
import type { LogState, Snapshot } from './types.ts'

const byText = ([a]: [string, unknown], [b]: [string, unknown]): number => a < b ? -1 : 1

/** The log as one JSON value, the same on every device that has the same changes. */
export const takeSnapshot = ({ heads, time, tables }: LogState): Snapshot => ({
  format: FORMAT,
  time,
  heads: [...heads].sort(byText).map(([device, head]) => ({ device, ...head })),
  tables: [...tables].sort(byText).map(([table, versions]) => ({
    table,
    versions: [...versions].sort(byText).map(([_id, version]) => ({ _id, ...version }))
  }))
})
