import type { LogState, Row } from './types.ts'

/** A table's records as they are now, without the removed ones. */
export const readTable = (state: LogState, table: string): Row[] =>
  [...state.tables.get(table)?.values() ?? []].flatMap(({ row }) => row ? [row] : [])
