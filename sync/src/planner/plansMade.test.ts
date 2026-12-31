import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { countPlan } from './countPlan.ts'
import { nextPlanAt } from './nextPlanAt.ts'
import { uncountPlan } from './uncountPlan.ts'

let database: TestDatabase
beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())

const DAY = 24 * 60 * 60_000
/** A plan made so many days ago. */
const made = async (account: UUID, daysAgo: number): Promise<UUID> => {
  const id = randomUUID()
  await countPlan(database.pool, account, id)
  await database.owner.query('update plans_made set made_at = now() - make_interval(secs => $2) where id = $1', [id, daysAgo * DAY / 1000])
  return id
}
/** Days until the next plan. */
const wait = async (account: UUID): Promise<number> => {
  const next = await nextPlanAt(database.pool, account)
  return next ? (next.getTime() - Date.now()) / DAY : 0
}

test('a new plan and one more, then ten days after the first of them', async () => {
  const ann = await database.addAccount()
  expect(await wait(ann)).toBe(0)
  await made(ann, 4)
  expect(await wait(ann)).toBe(0)
  await made(ann, 1)
  expect(await wait(ann)).toBeCloseTo(6, 2)
  expect(await wait(await database.addAccount())).toBe(0)
})

test('plans of more than ten days ago no longer count, and are forgotten at the next one', async () => {
  const ann = await database.addAccount()
  await made(ann, 10.1)
  await made(ann, 9.9)
  expect(await wait(ann)).toBe(0)
  await made(ann, 0)
  expect(await wait(ann)).toBeCloseTo(0.1, 2)
  expect((await database.owner.query('select from plans_made where account = $1', [ann])).rowCount).toBe(2)
})

test('a plan counts once, and one that was no good is given back, by its own account only', async () => {
  const [ann, bo] = [await database.addAccount(), await database.addAccount()]
  const first = await made(ann, 0)
  await countPlan(database.pool, ann, first)
  expect(await wait(ann)).toBe(0)
  const second = await made(ann, 0)
  await uncountPlan(database.pool, bo, second)
  expect(await wait(ann)).toBeGreaterThan(9)
  await uncountPlan(database.pool, ann, second)
  expect(await wait(ann)).toBe(0)
})
