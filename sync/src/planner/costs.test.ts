import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { deleteAccount } from '../account/deleteAccount.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { caps } from './caps.ts'
import { reserveCost } from './reserveCost.ts'
import { settleCost } from './settleCost.ts'
import type { Reservation } from './types.ts'

let database: TestDatabase
beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())
beforeEach(() => database.owner.query('truncate account_plan_costs, plan_costs'))

const reserve = async (account: UUID, dollars: number): Promise<Reservation> => {
  const reserved = await reserveCost(database.pool, account, dollars)
  if (typeof reserved === 'string') throw new Error(`no room: ${reserved}`)
  return reserved
}
/** What's counted this month, in dollars: everyone's, and an account's. */
const counted = async (account: UUID): Promise<[number, number]> => {
  const { rows: [row] } = await database.owner.query<{ app: number, account: number }>(
    `select coalesce((select sum(micros) from plan_costs), 0)::float / 1e6 as app,
       coalesce((select sum(micros) from account_plan_costs where account = $1), 0)::float / 1e6 as account`, [account])
  return [row?.app ?? NaN, row?.account ?? NaN]
}

describe('the caps on what plans cost', () => {
  test('are the ones that were agreed', () => {
    expect(caps).toEqual({ account: 3, app: 10, plans: 2, days: 10 })
  })

  test('what is put aside counts until the real cost takes its place', async () => {
    const ann = await database.addAccount()
    const reserved = await reserve(ann, 1.5)
    expect(reserved).toEqual({ month: `${new Date().toISOString().slice(0, 7)}-01`, micros: 1_500_000 })
    expect(await counted(ann)).toEqual([1.5, 1.5])
    await settleCost(database.pool, ann, reserved, 0.0213)
    expect(await counted(ann)).toEqual([0.0213, 0.0213])
  })

  test('an unknown cost stays counted in full, and one above what was put aside counts too', async () => {
    const ann = await database.addAccount()
    await settleCost(database.pool, ann, await reserve(ann, 1), null)
    expect(await counted(ann)).toEqual([1, 1])
    await settleCost(database.pool, ann, await reserve(ann, 0.5), 0.75)
    expect(await counted(ann)).toEqual([1.75, 1.75])
  })

  test("an account can use its cap to the cent, not more, and that doesn't stop another", async () => {
    const [ann, bo] = [await database.addAccount(), await database.addAccount()]
    await reserve(ann, 2)
    expect(await reserveCost(database.pool, ann, 1.000001)).toBe('account')
    await reserve(ann, 1)
    expect(await reserveCost(database.pool, ann, 0.000001)).toBe('account')
    await reserve(bo, 3)
    expect(await counted(ann)).toEqual([6, 3])
  })

  test('the cap for everyone holds when many ask at once', async () => {
    const accounts = await Promise.all(Array.from({ length: 12 }, () => database.addAccount()))
    const answers = await Promise.all(accounts.map(account => reserveCost(database.pool, account, 1)))
    expect(answers.filter(answer => answer === 'app')).toHaveLength(2)
    expect((await counted(randomUUID()))[0]).toBe(10)
  })

  test('so does the one of an account', async () => {
    const ann = await database.addAccount()
    const answers = await Promise.all(Array.from({ length: 8 }, () => reserveCost(database.pool, ann, 1)))
    expect(answers.filter(answer => answer === 'account')).toHaveLength(5)
  })

  test("last month doesn't count, and a request from then is settled there", async () => {
    const ann = await database.addAccount()
    const reserved = await reserve(ann, 3)
    await database.owner.query("update account_plan_costs set month = month - interval '1 month'")
    await database.owner.query("update plan_costs set month = month - interval '1 month'")
    await reserve(ann, 3)
    const { rows: [last] } = await database.owner.query<{ month: string }>('select min(month)::text as month from plan_costs')
    await settleCost(database.pool, ann, { ...reserved, month: last?.month ?? '' }, 0)
    expect(await counted(ann)).toEqual([3, 3])
  })

  test("a deleted account's cost stays in the total, and what it still had on its way is settled", async () => {
    const ann = await database.addAccount()
    const reserved = await reserve(ann, 2)
    await deleteAccount(database.pool, ann)
    expect(await counted(ann)).toEqual([2, 0])
    await settleCost(database.pool, ann, reserved, 0.5)
    expect(await counted(ann)).toEqual([0.5, 0])
  })

  test('the server can only get at the counts through its two functions, and only for an account', async () => {
    for (const table of ['plan_costs', 'account_plan_costs']) {
      await expect(database.pool.query(`select * from ${table}`)).rejects.toMatchObject({ code: '42501' })
      await expect(database.pool.query(`delete from ${table}`)).rejects.toMatchObject({ code: '42501' })
    }
    await expect(database.pool.query('select reserve_plan_cost(1, 10, 10)')).rejects.toThrow('an account')
    await expect(reserveCost(database.pool, await database.addAccount(), -1)).rejects.toThrow('an amount')
  })
})
