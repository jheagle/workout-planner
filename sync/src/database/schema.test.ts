import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { addEntries } from '../entries/addEntries.ts'
import { makeEntries } from '../test/makeEntries.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import type { UUID } from '../../../core/src/records/types.ts'
import { applySchema } from './applySchema.ts'
import { asAccount } from './asAccount.ts'

let database: TestDatabase
let ann: UUID
let bo: UUID

beforeAll(async () => {
  database = await testDatabase()
  ;[ann, bo] = [await database.addAccount(), await database.addAccount()]
  await addEntries(database.pool, ann, makeEntries(randomUUID(), 1, 3))
  await addEntries(database.pool, bo, makeEntries(randomUUID(), 1, 2))
})
afterAll(() => database.close())

test('a database from before shared computers gets the column, and its sessions stay', async () => {
  await database.owner.query('alter table sessions drop column is_shared')
  await database.owner.query("insert into sessions (token_hash, account) values (sha256('before'), $1)", [ann])
  await applySchema(database.owner)
  expect((await database.owner.query('select is_shared from sessions')).rows).toEqual([{ is_shared: false }])
})

describe('the database keeps accounts apart on its own', () => {
  test('a query with no "where" finds only that account', async () => {
    const found = await asAccount(database.pool, ann, async client => ({
      accounts: (await client.query('select id from accounts')).rows,
      entries: (await client.query('select distinct account from entries')).rows
    }))
    expect(found).toEqual({ accounts: [{ id: ann }], entries: [{ account: ann }] })
  })

  test('without an account, nothing is found, also on a connection that just had one', async () => {
    await asAccount(database.pool, ann, client => client.query('select 1'))
    for (let turn = 0; turn < 8; turn++) {
      expect((await database.pool.query('select * from entries')).rows).toEqual([])
    }
  })

  test("an entry can't be written into another account", async () => {
    await expect(asAccount(database.pool, ann, client => client.query(
      `insert into entries (account, place, device, number, iv, data) values ($1, 99, $2, 1, '\\x000000000000000000000000', '\\x00')`,
      [bo, randomUUID()]))).rejects.toThrow('row-level security')
  })

  test.each([
    ['change an entry', "update entries set data = '\\x00'"],
    ['remove an entry', 'delete from entries'],
    ['change a locked key', "update recovery_locks set data = sha256('x') || '\\x00000000000000000000000000000000'"],
    ['remove a locked key', 'delete from recovery_locks'],
    ['remove an account', 'delete from accounts'],
    ['add an account', "insert into accounts (id, email) values (gen_random_uuid(), 'new@example.com')"],
    ['change its email address', "update accounts set email = 'new@example.com'"],
    ['read the sign-in links', 'select * from sign_in_links'],
    ['get an account without a link', "select * from finish_sign_in('new@example.com')"],
    ['add a sign-in link past the count', "insert into sign_in_links (token_hash, request_hash, code_hash, email) values (sha256('x'), sha256('x'), sha256('x'), 'new@example.com')"],
    ['turn the rules off', 'alter table entries disable row level security']
  ])("the server's own sign-in can't %s", async (_, statement) => {
    await expect(asAccount(database.pool, ann, client => client.query(statement))).rejects.toThrow(/permission denied|must be owner/)
  })

  test('running the schema again changes nothing', async () => {
    await applySchema(database.owner)
    expect((await database.owner.query<{ count: number }>('select count(*)::int as count from entries')).rows[0]?.count).toBe(5)
  })
})
