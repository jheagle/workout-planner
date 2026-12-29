import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { withSetting } from '../database/withSetting.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { createSession } from './createSession.ts'
import { endOtherSessions } from './endOtherSessions.ts'
import { endSession } from './endSession.ts'
import { findSession } from './findSession.ts'
import { hashToken } from './hashToken.ts'
import { lifetimes } from './lifetimes.ts'

let database: TestDatabase
let ann: UUID
let bo: UUID

beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())
beforeEach(async () => { [ann, bo] = [await database.addAccount(), await database.addAccount()] })

/** Make a session older than it is. */
const age = (token: string, column: 'created_at' | 'last_used', days: number) =>
  database.owner.query(`update sessions set ${column} = now() - make_interval(days => $2) where token_hash = decode($1, 'hex')`, [hashToken(token), days])
const count = async (account: UUID) =>
  (await database.owner.query('select 1 from sessions where account = $1', [account])).rowCount

describe('sessions', () => {
  test('a token finds its account, and a wrong one finds nobody', async () => {
    const [annToken, boToken] = [await createSession(database.pool, ann), await createSession(database.pool, bo)]
    expect(annToken).toMatch(/^[\w-]{43}$/)
    expect(await findSession(database.pool, annToken)).toBe(ann)
    expect(await findSession(database.pool, boToken)).toBe(bo)
    expect(await findSession(database.pool, 'x'.repeat(43))).toBeNull()
  })

  test('the database never holds the token', async () => {
    const token = await createSession(database.pool, ann)
    const { rows } = await database.owner.query<{ row: string }>('select sessions::text as row from sessions where account = $1', [ann])
    expect(rows).toHaveLength(1)
    expect(rows[0]?.row).not.toContain(token)
    expect(rows[0]?.row).not.toContain(Buffer.from(token).toString('hex'))
    expect(rows[0]?.row).not.toContain(Buffer.from(token, 'base64url').toString('hex'))
  })

  test.each([['last_used', lifetimes.unused], ['created_at', lifetimes.most]] as const)('it runs out by %s after %i days', async (column, days) => {
    const token = await createSession(database.pool, ann)
    await age(token, column, days - 1)
    expect(await findSession(database.pool, token)).toBe(ann)
    await age(token, column, days + 1)
    expect(await findSession(database.pool, token)).toBeNull()
  })

  test('on a shared computer it runs out after hours, also when it is used, and the next sign-in removes it', async () => {
    const [shared, own] = [await createSession(database.pool, ann, true), await createSession(database.pool, ann)]
    const started = (hours: number) => database.owner.query('update sessions set created_at = now() - make_interval(hours => $2) where account = $1', [ann, hours])
    await started(lifetimes.shared - 1)
    expect(await Promise.all([shared, own].map(token => findSession(database.pool, token)))).toEqual([ann, ann])
    await started(lifetimes.shared + 1)
    expect(await Promise.all([shared, own].map(token => findSession(database.pool, token)))).toEqual([null, ann])
    await createSession(database.pool, bo)
    expect(await count(ann)).toBe(2)
    await createSession(database.pool, ann)
    expect(await count(ann)).toBe(2)
  })

  test('using it keeps it going', async () => {
    const token = await createSession(database.pool, ann)
    await age(token, 'last_used', lifetimes.unused - 1)
    await findSession(database.pool, token)
    const { rows } = await database.owner.query("select last_used > now() - interval '1 minute' as fresh from sessions where account = $1", [ann])
    expect(rows).toEqual([{ fresh: true }])
  })

  test('signing in removes the sessions that ran out, and no others', async () => {
    const [old, current] = [await createSession(database.pool, ann), await createSession(database.pool, ann)]
    const other = await createSession(database.pool, bo)
    await age(old, 'last_used', lifetimes.unused + 1)
    await age(other, 'last_used', lifetimes.unused + 1)
    await createSession(database.pool, ann)
    expect([await count(ann), await count(bo)]).toEqual([2, 1])
    expect(await findSession(database.pool, current)).toBe(ann)
  })

  test('signing out ends one session, and signing the others out ends all but one of that account', async () => {
    const [phone, laptop, tablet] = [await createSession(database.pool, ann), await createSession(database.pool, ann), await createSession(database.pool, ann)]
    const other = await createSession(database.pool, bo)
    await endSession(database.pool, phone)
    expect(await Promise.all([phone, laptop, tablet, other].map(token => findSession(database.pool, token)))).toEqual([null, ann, ann, bo])
    await endOtherSessions(database.pool, ann, tablet)
    expect(await Promise.all([laptop, tablet, other].map(token => findSession(database.pool, token)))).toEqual([null, ann, bo])
  })

  test('the database shows only this session, or only this account\'s, whatever the query asks for', async () => {
    const token = await createSession(database.pool, ann)
    await createSession(database.pool, ann)
    await createSession(database.pool, bo)
    const all = 'select account from sessions'
    expect((await withSetting(database.pool, 'sync.session', hashToken(token), client => client.query(all))).rows).toEqual([{ account: ann }])
    expect((await asAccount(database.pool, ann, client => client.query(all))).rows).toEqual([{ account: ann }, { account: ann }])
    expect((await database.pool.query(all)).rows).toEqual([])
  })

  test("a session can't be made for another account, or moved to one", async () => {
    const add = "insert into sessions (token_hash, account) values (decode($1, 'hex'), $2)"
    const hash = hashToken('new')
    await expect(asAccount(database.pool, ann, client => client.query(add, [hash, bo]))).rejects.toThrow('row-level security')
    await expect(withSetting(database.pool, 'sync.session', hash, client => client.query(add, [hash, bo]))).rejects.toThrow('row-level security')
    await expect(asAccount(database.pool, ann, client => client.query('update sessions set account = $1', [bo]))).rejects.toThrow('permission denied')
  })
})
