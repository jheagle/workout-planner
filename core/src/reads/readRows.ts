import type { doQuery } from './createReads.ts'

/**
 * Run one read and give its rows typed: json-fs-query resolves to one result per query, untyped. The caller names
 * the row shape it expects.
 * @param query - json-fs-query's query
 * @param queryString - one read
 * @returns The rows read, or none when the read returned nothing
 */
export const readRows = async <Row>(query: doQuery, queryString: string): Promise<Row[]> => {
  const [rows] = await query(queryString) as [Row[] | undefined]
  return rows ?? []
}
