import type { DateString } from '../../../../core/src/dates/types'
import type { Row } from '../../../../core/src/changes/types'
import { userStore } from './userStore'

/** How many records a table has, and the days they're from. */
export type TableSummary = { table: string, count: number, from?: DateString, to?: DateString }

/**
 * What the user has on this device, by table; empty tables are left out.
 * @throws When the data can't be read.
 */
export const summarizeData = async (): Promise<TableSummary[]> => {
  const store = await userStore()
  return store.tables().flatMap(table => {
    const rows = store.read(table) as Array<Row & { date?: DateString }>
    const dates = rows.flatMap(({ date }) => date ?? []).sort()
    const [from] = dates
    const to = dates.at(-1)
    return rows.length === 0 ? [] : [{ table, count: rows.length, ...(from && to ? { from, to } : {}) }]
  })
}
