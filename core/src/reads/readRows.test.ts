import { describe, expect, test } from 'vitest'
import { readRows } from './readRows.ts'

describe('readRows', () => {
  test('gives the first result\'s rows', async () => {
    const query = (queryString?: string) => Promise.resolve([[{ read: queryString }], ['second result']])
    expect(await readRows(query, 'read muscles')).toEqual([{ read: 'read muscles' }])
  })

  test('gives no rows when the read returned nothing', async () => {
    expect(await readRows(() => Promise.resolve([]), 'read muscles')).toEqual([])
  })
})
