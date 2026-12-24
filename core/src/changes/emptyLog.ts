import type { LogState } from './types.ts'

/** A log with nothing in it yet. */
export const emptyLog = (): LogState => ({ heads: new Map(), time: 0, tables: new Map() })
