import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { makeEntries } from '../test/makeEntries.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { addEntries } from './addEntries.ts'
import { limits } from './limits.ts'
import { listEntries } from './listEntries.ts'

let database: TestDatabase
beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())

describe('listEntries', () => {
  test('gives what came after a place, and says when there is more', async () => {
    const account = await database.addAccount()
    await addEntries(database.pool, account, makeEntries(randomUUID(), 1, 5))
    const places = async (after?: number, limit?: number) => {
      const { entries, more } = await listEntries(database.pool, account, after, limit)
      return [entries.map(({ place }) => place), more]
    }
    expect(await places()).toEqual([[1, 2, 3, 4, 5], false])
    expect(await places(0, 2)).toEqual([[1, 2], true])
    expect(await places(3, 2)).toEqual([[4, 5], false])
    expect(await places(5)).toEqual([[], false])
  })

  test('large entries come over several answers, never an empty one', async () => {
    const account = await database.addAccount()
    const count = Math.ceil(limits.page / limits.entry) + 4
    await addEntries(database.pool, account, makeEntries(randomUUID(), 1, count, limits.entry))
    const first = await listEntries(database.pool, account)
    expect(first.entries).toHaveLength(limits.page / limits.entry)
    expect(first.more).toBe(true)
    const rest = await listEntries(database.pool, account, first.entries.length)
    expect(rest.entries).toHaveLength(4)
    expect(rest.more).toBe(false)
  })

  test("shows nothing of another account's", async () => {
    const [ann, bo] = [await database.addAccount(), await database.addAccount()]
    await addEntries(database.pool, ann, makeEntries(randomUUID(), 1, 3))
    expect(await listEntries(database.pool, bo)).toEqual({ entries: [], more: false })
  })
})
