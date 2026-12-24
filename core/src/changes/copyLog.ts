import type { UUID } from '../records/types.ts'
import type { Head, LogState, Version } from './types.ts'

/** A log that mergeChange may change in place. */
export type OpenLog = { heads: Map<UUID, Head>, time: number, tables: Map<string, Map<UUID, Version>> }

/** A copy of a log to work on. The records themselves are shared: they're replaced, never changed. */
export const copyLog = ({ heads, time, tables }: LogState): OpenLog => ({
  heads: new Map(heads),
  time,
  tables: new Map([...tables].map(([table, versions]) => [table, new Map(versions)]))
})
