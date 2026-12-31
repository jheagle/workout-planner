import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { addEntries } from '../entries/addEntries.ts'
import { addRecoveryLock } from '../key/addRecoveryLock.ts'
import { keepPassphraseLock } from '../key/keepPassphraseLock.ts'
import { countPlan } from '../planner/countPlan.ts'
import { reserveCost } from '../planner/reserveCost.ts'
import { createSession } from '../sessions/createSession.ts'
import { findSession } from '../sessions/findSession.ts'
import { sendLink } from '../signIn/sendLink.ts'
import { makeEntries } from '../test/makeEntries.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { deleteAccount } from './deleteAccount.ts'

let database: TestDatabase
beforeAll(async () => { database = await testDatabase() })
afterAll(async () => { await database.close() })

/** An account with something in every table. */
const fill = async (): Promise<{ account: UUID, token: string }> => {
  const account = await database.addAccount()
  await addEntries(database.pool, account, makeEntries(crypto.randomUUID(), 1, 3))
  await addRecoveryLock(database.pool, account, { iv: randomBytes(12), data: randomBytes(48) })
  await keepPassphraseLock(database.pool, account, { salt: randomBytes(16), memory: 19456, passes: 2, iv: randomBytes(12), data: randomBytes(48) })
  await sendLink(database.pool, `${account}@example.com`, 'https://app.example', () => Promise.resolve())
  await database.owner.query("insert into passkeys (id, account, public_key, counter) values ($1, $2, '', 0)", [randomBytes(16), account])
  await countPlan(database.pool, account, crypto.randomUUID())
  await reserveCost(database.pool, account, 0.01)
  await createSession(database.pool, account)
  return { account, token: await createSession(database.pool, account) }
}
/** How often an account's id or address is in the database: every table, every column. */
const mentions = async (account: UUID): Promise<Record<string, number>> => {
  const { rows } = await database.owner.query<{ name: string }>("select tablename as name from pg_tables where schemaname = 'public' order by 1")
  const found = await Promise.all(rows.map(async ({ name }) => {
    const { rows: [row] } = await database.owner.query<{ count: number }>(`select count(*)::int as count from ${name} as t where t::text like $1`, [`%${account}%`])
    return [name, row?.count ?? 0] as const
  }))
  return Object.fromEntries(found)
}

test("deletes everything of one account, in every table, and nothing of another's", async () => {
  const [ann, bo] = [await fill(), await fill()]
  const all = { account_plan_costs: 1, accounts: 1, entries: 3, passkeys: 1, passphrase_locks: 1, plan_costs: 0, plans_made: 1, recovery_locks: 1, sessions: 2, sign_in_links: 1 }
  // A new table has to be added here, and be emptied too
  expect(await mentions(ann.account)).toEqual(all)
  await deleteAccount(database.pool, ann.account)
  expect(Object.values(await mentions(ann.account))).toEqual(Object.keys(all).map(() => 0))
  expect(await findSession(database.pool, ann.token)).toBeNull()
  expect(await mentions(bo.account)).toEqual(all)
  expect(await findSession(database.pool, bo.token)).toBe(bo.account)
  // Fine when it's gone already
  await deleteAccount(database.pool, ann.account)
})

test('without an account set, it deletes nothing', async () => {
  const { account } = await fill()
  await database.pool.query('select delete_own_account()')
  expect(await mentions(account)).toMatchObject({ accounts: 1, entries: 3 })
})
