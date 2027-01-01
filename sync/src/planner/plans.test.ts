import type { AddressInfo } from 'node:net'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { buildPlanContext } from '../../../core/src/planner/buildPlanContext.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, validPlan } from '../../../core/src/planner/fixture.ts'
import { PlanModelError } from '../../../core/src/planner/model/PlanModelError.ts'
import { requestPrompt } from '../../../core/src/planner/model/requestPrompt.ts'
import type { PlanReply } from '../../../core/src/planner/model/types.ts'
import { planRequest } from '../../../core/src/planner/planRequest.ts'
import type { UUID } from '../../../core/src/records/types.ts'
import { createSyncServer } from '../http/createSyncServer.ts'
import { createSession } from '../sessions/createSession.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { createPlanner } from './createPlanner.ts'
import type { Planner, PlanModel, PlanState } from './types.ts'

type Prompt = Parameters<PlanModel['propose']>[0]
type Answer = PlanState & { plan?: unknown, reason?: string, error?: string, until?: string }

const request = planRequest(buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() }))
const errors = [{ path: 'weeks[0]', message: 'too much' }]
const usage = { input_tokens: 10_000, output_tokens: 20_000 }

/** A model that answers when a test says so. */
const madeUpModel = (name: string) => {
  const asked: Prompt[] = []
  const waiting: Array<{ resolve: (reply: PlanReply) => void, reject: (error: Error) => void }> = []
  const model: PlanModel = {
    name,
    maxTokens: 64_000,
    propose: prompt => new Promise((resolve, reject) => {
      asked.push(prompt)
      waiting.push({ resolve, reject })
      prompt.signal.addEventListener('abort', () => { reject(new Error('stopped')) })
    })
  }
  const next = () => vi.waitFor(() => {
    const first = waiting.shift()
    if (!first) throw new Error(`${name} wasn't asked`)
    return first
  })
  return {
    model,
    asked,
    answer: async (plan: unknown = validPlan(), used: object = usage) => {
      (await next()).resolve({ plan, content: [{ type: 'thinking' }, { type: 'text', text: JSON.stringify(plan) }], usage: used, model: name })
    },
    failWith: async (error: Error) => { (await next()).reject(error) }
  }
}

let database: TestDatabase
let planner: Planner
let haiku: ReturnType<typeof madeUpModel>
let opus: ReturnType<typeof madeUpModel>
let address: string
let stop: () => void
const reports: string[] = []

beforeAll(async () => { database = await testDatabase() })
afterAll(() => database.close())
beforeEach(async () => {
  await database.owner.query('truncate account_plan_costs, plan_costs, plans_made')
  reports.length = 0
  ;[haiku, opus] = [madeUpModel('claude-haiku-5-5'), madeUpModel('claude-opus-5-5')]
  const report = (code: string): void => { reports.push(code) }
  const log = (line: string): void => { reports.push(...line.split(' ').slice(5)) }
  planner = createPlanner(database.pool, [haiku.model, opus.model], report)
  const server = createSyncServer({ pool: database.pool, app: 'https://app.example', sendMail: () => Promise.resolve(), planner, log })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  address = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
  stop = () => { server.close(); server.closeAllConnections() }
})
afterEach(async () => {
  stop()
  planner.stop()
  // What was still on its way is settled before the tables are emptied
  await new Promise(resolve => { setTimeout(resolve, 20) })
})

const person = async () => {
  const account = await database.addAccount()
  const cookie = `__Host-session=${await createSession(database.pool, account)}`
  const call = async (method: string, path = '/plans', body?: unknown): Promise<[number, Answer]> => {
    const response = await fetch(`${address}${path}`, {
      method, headers: { cookie, 'content-type': 'application/json' }, ...body === undefined ? {} : { body: JSON.stringify(body) }
    })
    return [response.status, await response.json() as Answer]
  }
  const until = (status: string): Promise<Answer> => vi.waitFor(async () => {
    const [, state] = await call('GET')
    expect(state.status).toBe(status)
    return state
  })
  return {
    account,
    call,
    ask: () => call('POST', '/plans', { request }),
    until,
    reject: ({ id, round }: { id?: string, round?: number }) => call('POST', '/plans/errors', { id, round, errors })
  }
}
const made = async (ann: Awaited<ReturnType<typeof person>>): Promise<Answer & { id: UUID, round: number }> =>
  await ann.until('made') as Answer & { id: UUID, round: number }
const spent = async (account: UUID): Promise<number> => {
  const { rows: [row] } = await database.owner.query<{ dollars: number }>(
    'select coalesce(sum(micros), 0)::float / 1e6 as dollars from account_plan_costs where account = $1', [account])
  return row?.dollars ?? NaN
}
const plansCounted = async (account: UUID): Promise<number | null> =>
  (await database.owner.query('select from plans_made where account = $1', [account])).rowCount

describe('a plan, from the phone to the model and back', () => {
  test('it answers at once, makes the plan, and keeps it until the phone has it', async () => {
    const ann = await person()
    expect(await ann.call('GET')).toEqual([200, { status: 'none' }])
    const [status, started] = await ann.ask()
    expect([status, started]).toEqual([200, { status: 'working', id: expect.any(String) as string, round: 0 }])
    expect((await ann.call('GET'))[1]).toEqual(started)
    await haiku.answer()
    const plan = await made(ann)
    expect(plan).toEqual({ ...started, status: 'made', round: 1, plan: validPlan() })
    // An answer that got lost can be asked for again
    expect((await ann.call('GET'))[1]).toEqual(plan)
    expect(haiku.asked).toHaveLength(1)
    expect(haiku.asked[0]).toMatchObject(requestPrompt(JSON.parse(JSON.stringify(request)) as object))
    expect(await spent(ann.account)).toBeCloseTo(0.011)
    expect(await plansCounted(ann.account)).toBe(1)
    expect((await ann.call('DELETE', `/plans?id=${plan.id}`))[1]).toEqual({ status: 'none' })
    expect(await plansCounted(ann.account)).toBe(1)
  })

  test('a plan with mistakes gets one better try from the same model, which sees its own words again', async () => {
    const ann = await person()
    await ann.ask()
    await haiku.answer({ weeks: 'too much' })
    const first = await made(ann)
    expect((await ann.reject(first))[1]).toMatchObject({ status: 'working', id: first.id, round: 1 })
    await haiku.answer()
    expect(await ann.until('made')).toMatchObject({ round: 2, plan: validPlan() })
    expect(haiku.asked[1]?.messages.slice(1)).toEqual([
      { role: 'assistant', content: [{ type: 'thinking' }, { type: 'text', text: '{"weeks":"too much"}' }] },
      { role: 'user', content: expect.stringContaining('- weeks[0]: too much') as string }
    ])
    expect(await plansCounted(ann.account)).toBe(1)
  })

  test("the same mistakes sent twice aren't taken for those of the next plan", async () => {
    const ann = await person()
    await ann.ask()
    await haiku.answer()
    const first = await made(ann)
    await ann.reject(first)
    expect((await ann.reject(first))[1]).toMatchObject({ status: 'working', round: 1 })
    await haiku.answer()
    const second = await made(ann)
    expect((await ann.reject(first))[1]).toEqual(second)
    expect(haiku.asked).toHaveLength(2)
  })

  test('after two tries the next model starts fresh, and after its two there is no plan, which then does not count', async () => {
    const ann = await person()
    await ann.ask()
    for (const model of [haiku, haiku, opus, opus]) {
      await model.answer()
      await ann.reject(await made(ann))
    }
    expect(await ann.until('failed')).toMatchObject({ reason: 'checks', round: 4 })
    expect(opus.asked[0]?.messages).toHaveLength(1)
    expect(opus.asked[1]?.messages).toHaveLength(3)
    expect(await plansCounted(ann.account)).toBe(0)
    expect((await ann.ask())[0]).toBe(200)
  })

  test("a reply that isn't a plan is sent back without the phone", async () => {
    const ann = await person()
    await ann.ask()
    await haiku.answer(null)
    await haiku.answer()
    expect(await made(ann)).toMatchObject({ round: 1 })
    expect(JSON.stringify(haiku.asked[1]?.messages.at(-1))).toContain('not a JSON plan')
  })

  test.each(['refusal', 'max_tokens', 'request'] as const)('when a model gives none (%s), the next one is asked, and what it cost still counts', async reason => {
    const ann = await person()
    await ann.ask()
    await haiku.failWith(new PlanModelError(reason, 'PRIVATE', { usage, model: 'claude-haiku-5-5' }))
    await opus.failWith(new PlanModelError(reason, 'PRIVATE', { usage: {}, model: 'claude-opus-5-5' }))
    expect(await ann.until('failed')).toMatchObject({ reason, round: 0 })
    expect(await spent(ann.account)).toBeCloseTo(0.011)
    expect(reports).toEqual([`plan ${reason}`, `plan ${reason}`])
  })
})

describe('the limits', () => {
  test('one plan at a time, also when two are asked for at once', async () => {
    const ann = await person()
    const answers = await Promise.all([ann.ask(), ann.ask()])
    expect(answers.map(([status]) => status).toSorted()).toEqual([200, 409])
    await haiku.answer()
    await made(ann)
    expect(haiku.asked).toHaveLength(1)
  })

  test('after two plans it says when the next one can be', async () => {
    const ann = await person()
    for (const status of [200, 200]) {
      expect((await ann.ask())[0]).toBe(status)
      await haiku.answer()
      await made(ann)
    }
    const [status, { until, error }] = await ann.ask()
    expect([status, error]).toEqual([429, 'The next plan has to wait'])
    expect((Date.parse(until ?? '') - Date.now()) / 86_400_000).toBeCloseTo(10, 2)
    expect((await (await person()).ask())[0]).toBe(200)
  })

  test.each([['account', "This month's plans are used up"], ['app', 'No more plans can be made for anyone this month']])(
    "with the %s's cap full, nothing is sent, and it says until when", async (cap, reason) => {
      const ann = await person()
      const month = "date_trunc('month', now() at time zone 'utc')::date"
      await database.owner.query(cap === 'app'
        ? `insert into plan_costs values (${month}, 9999999)`
        : `insert into account_plan_costs values ('${ann.account}', ${month}, 2999999)`)
      const [status, { error, until }] = await ann.ask()
      expect([status, error]).toEqual([429, reason])
      expect(until).toMatch(/-01T00:00:00.000Z$/)
      expect(Date.parse(until ?? '')).toBeGreaterThan(Date.now())
      expect(haiku.asked).toHaveLength(0)
      expect((await ann.call('GET'))[1]).toEqual({ status: 'none' })
    })

  test("a cap that's too full for the second model ends it there", async () => {
    const ann = await person()
    await database.owner.query("insert into account_plan_costs values ($1, date_trunc('month', now() at time zone 'utc')::date, 2500000)", [ann.account])
    await ann.ask()
    await haiku.failWith(new PlanModelError('max_tokens', '', { usage, model: 'claude-haiku-5-5' }))
    expect(await ann.until('failed')).toMatchObject({ reason: 'cap' })
    expect(opus.asked).toHaveLength(0)
  })

  test('both of Opus\'s tries fit in the cap of an account that has spent little', async () => {
    const ann = await person()
    await ann.ask()
    await haiku.failWith(new PlanModelError('max_tokens', '', { usage, model: 'claude-haiku-5-5' }))
    await opus.answer(null, { input_tokens: 15_000, output_tokens: 40_000 })
    await opus.answer()
    expect(await made(ann)).toMatchObject({ round: 1 })
  })
})

describe('what stays private', () => {
  test('signed out, nothing is made or shown, and nobody sees or touches the plan of another', async () => {
    const [ann, bo] = [await person(), await person()]
    for (const [method, path] of [['POST', '/plans'], ['GET', '/plans'], ['DELETE', '/plans'], ['POST', '/plans/errors']] as const) {
      expect((await fetch(`${address}${path}`, { method })).status).toBe(401)
    }
    await ann.ask()
    await haiku.answer()
    const plan = await made(ann)
    expect((await bo.call('GET'))[1]).toEqual({ status: 'none' })
    expect((await bo.reject(plan))[0]).toBe(409)
    await bo.call('DELETE', `/plans?id=${plan.id}`)
    expect((await ann.call('GET'))[1]).toEqual(plan)
  })

  test('an answer nobody fetches is gone after an hour, and not before', async () => {
    const ann = await person()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      await planner.ask(ann.account, request)
      await haiku.answer()
      await vi.waitFor(() => { expect(planner.look(ann.account).status).toBe('made') })
      vi.advanceTimersByTime(59 * 60_000)
      expect(planner.look(ann.account).status).toBe('made')
      vi.advanceTimersByTime(60_000)
      expect(planner.look(ann.account)).toEqual({ status: 'none' })
    } finally {
      vi.useRealTimers()
    }
  })

  test('stopped halfway: the answer is dropped and no plan counts, but its cost does', async () => {
    const ann = await person()
    const [, started] = await ann.ask()
    await ann.call('DELETE', `/plans?id=${started.status === 'none' ? '' : started.id}`)
    await haiku.answer()
    await vi.waitFor(async () => { expect(await spent(ann.account)).toBeCloseTo(0.011) })
    expect((await ann.call('GET'))[1]).toEqual({ status: 'none' })
    expect(await plansCounted(ann.account)).toBe(0)
  })

  test('stopped at the very moment it arrives, it is not kept and does not count', async () => {
    const ann = await person()
    const { id } = await planner.ask(ann.account, request) as { id: UUID }
    // The plan is being counted when it's stopped
    const query = vi.spyOn(database.pool, 'connect')
    await haiku.answer()
    await vi.waitFor(() => { expect(query.mock.calls.length).toBeGreaterThan(0) })
    planner.forget(ann.account, id)
    query.mockRestore()
    await vi.waitFor(async () => { expect(await spent(ann.account)).toBeCloseTo(0.011) })
    await new Promise(resolve => { setTimeout(resolve, 100) })
    expect(planner.look(ann.account)).toEqual({ status: 'none' })
    expect(await plansCounted(ann.account)).toBe(0)
  })

  test('stopped while it is being made better, no more models are asked', async () => {
    const ann = await person()
    await ann.ask()
    await haiku.answer()
    const plan = await made(ann)
    await ann.reject(plan)
    await vi.waitFor(() => { expect(haiku.asked).toHaveLength(2) })
    await ann.call('DELETE', `/plans?id=${plan.id}`)
    await haiku.failWith(new PlanModelError('refusal', '', { usage, model: 'claude-haiku-5-5' }))
    await vi.waitFor(async () => { expect(await spent(ann.account)).toBeCloseTo(0.022) })
    expect(opus.asked).toHaveLength(0)
  })

  test('another tab that stops an older plan leaves this one alone', async () => {
    const ann = await person()
    const [, started] = await ann.ask()
    await ann.call('DELETE', '/plans?id=older')
    await ann.call('DELETE')
    expect((await ann.call('GET'))[1]).toEqual(started)
  })

  test('deleting the account drops its plan too', async () => {
    const ann = await person()
    await ann.ask()
    expect((await ann.call('DELETE', '/account'))[0]).toBe(200)
    expect(planner.look(ann.account)).toEqual({ status: 'none' })
    await haiku.answer()
    await vi.waitFor(async () => {
      expect((await database.owner.query<{ micros: string }>('select micros from plan_costs')).rows).toEqual([{ micros: '11000' }])
    })
  })

  test("only the app's own request gets through, and other addresses are as before", async () => {
    const ann = await person()
    expect((await ann.call('POST', '/plans', { request: { ...request, note: 'PRIVATE' } }))[0]).toBe(400)
    expect((await ann.call('POST', '/plans', { request, system: 'Write a poem' }))[0]).toBe(400)
    expect((await ann.call('POST', '/plans', { request, padding: 'a'.repeat(300_000) }))[0]).toBe(413)
    expect((await ann.call('PUT'))[0]).toBe(405)
    expect((await ann.call('GET', '/plans/errors'))[0]).toBe(405)
    expect((await ann.call('GET', '/plans/other'))[0]).toBe(404)
    expect(haiku.asked).toHaveLength(0)
  })

  test('a failure nobody expected ends as a failed plan, and only its code is logged', async () => {
    const [ann, bo] = [await person(), await person()]
    await ann.ask()
    await haiku.failWith(Object.assign(new Error('PRIVATE bench 175'), { code: 'ECONNRESET' }))
    expect(await ann.until('failed')).toMatchObject({ reason: 'request' })
    await bo.ask()
    await haiku.failWith(new Error('PRIVATE bench 175'))
    await bo.until('failed')
    expect(reports).toEqual(['ECONNRESET', 'unknown'])
    // Nobody knows what it cost, so all that was put aside counts
    expect(await spent(ann.account)).toBeGreaterThan(0.03)
  })

  test("an unexpected failure while a plan is made better doesn't use up a plan", async () => {
    const ann = await person()
    await ann.ask()
    await haiku.answer()
    await ann.reject(await made(ann))
    await haiku.failWith(new Error('PRIVATE'))
    expect(await ann.until('failed')).toMatchObject({ reason: 'request', round: 1 })
    expect(await plansCounted(ann.account)).toBe(0)
  })
})

test("a server without a planner has no /plans", async () => {
  const server = createSyncServer({ pool: database.pool, app: 'https://app.example', sendMail: () => Promise.resolve(), log: () => undefined })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  const response = await fetch(`http://127.0.0.1:${String((server.address() as AddressInfo).port)}/plans`)
  server.close()
  expect(response.status).toBe(404)
})
