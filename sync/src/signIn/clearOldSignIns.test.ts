import { afterAll, beforeAll, expect, test } from 'vitest'
import { createSession } from '../sessions/createSession.ts'
import { hashToken } from '../sessions/hashToken.ts'
import { lifetimes } from '../sessions/lifetimes.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { clearOldSignIns } from './clearOldSignIns.ts'

let database: TestDatabase
beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())

test('links go after an hour, also when nobody asks for a new one', async () => {
  await database.owner.query(`insert into sign_in_links (token_hash, request_hash, code_hash, email, created_at)
    select hash, hash, hash, minutes || '@example.com', now() - make_interval(mins => minutes) from unnest(array[1, 59, 61, 6000]) as minutes, sha256(minutes::text::bytea) as hash`)
  await clearOldSignIns(database.pool)
  expect((await database.owner.query('select email from sign_in_links order by created_at desc')).rows).toEqual([{ email: '1@example.com' }, { email: '59@example.com' }])
})

const day = 24
test.each([
  ['unused', 'last_used', lifetimes.unused * day, false],
  ['in all', 'created_at', lifetimes.most * day, false],
  ['on a shared computer', 'created_at', lifetimes.shared, true]
] as const)('a session goes when its time is over, and not before: %s', async (_, column, hours, isShared) => {
  const account = await database.addAccount()
  const [works, ranOut, fresh] = [await createSession(database.pool, account, isShared), await createSession(database.pool, account, isShared), await createSession(database.pool, account)]
  const age = (token: string, hoursAgo: number) =>
    database.owner.query(`update sessions set ${column} = now() - make_interval(hours => $2) where token_hash = decode($1, 'hex')`, [hashToken(token), hoursAgo])
  await age(works, hours - 1)
  await age(ranOut, hours + 1)
  await clearOldSignIns(database.pool)
  const { rows } = await database.owner.query<{ hash: string }>("select encode(token_hash, 'hex') as hash from sessions where account = $1", [account])
  expect(rows.map(({ hash }) => hash).toSorted()).toEqual([works, fresh].map(hashToken).toSorted())
})
