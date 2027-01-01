import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { buildPlanContext } from '../../../../core/src/planner/buildPlanContext'
import { checkPlan } from '../../../../core/src/planner/checks/checkPlan'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, validPlan } from '../../../../core/src/planner/fixture'
import { hideNames } from '../../../../core/src/planner/hideNames'
import { planRequest } from '../../../../core/src/planner/planRequest'
import { askServerPlanner } from './askServerPlanner'
import { Paused } from './Paused'

const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })
/** Breaks the rules: its first week is gone. */
const badPlan = () => ({ ...validPlan(), weeks: validPlan().weeks.slice(1) })
const working = (round = 0) => ({ status: 'working', id: 'a', round })
const made = (plan: unknown, round = 1) => ({ status: 'made', id: 'a', round, plan })

type Call = { method: string, url: string, body: unknown }
let calls: Call[]
/** What the server answers, in order: a state, an error's status and body, or a lost connection. The last one stays. */
let answers: Array<object | [number, object] | Error>

beforeEach(() => {
  vi.useFakeTimers()
  calls = []
  vi.stubGlobal('fetch', vi.fn((url: string, { method = 'GET', body }: RequestInit = {}) => {
    calls.push({ method, url, body: typeof body === 'string' ? JSON.parse(body) : undefined })
    if (method === 'DELETE') return Promise.resolve(Response.json({ status: 'none' }))
    const next = answers.length > 1 ? answers.shift() : answers[0]
    if (next instanceof Error) return Promise.reject(next)
    return Promise.resolve(Array.isArray(next) ? Response.json(next[1], { status: next[0] as number }) : Response.json(next))
  }))
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

/** Ask, and let the time pass. */
const ask = async (signal = new AbortController().signal, waiting?: Parameters<typeof askServerPlanner>[3]) => {
  const result = askServerPlanner('/sync', context, signal, waiting).then(plan => ({ plan }), (error: unknown) => ({ error }))
  await vi.runAllTimersAsync()
  return result
}
const methods = () => calls.map(({ method, url }) => `${method} ${url}`)

test('only the allowed fields go out, and the server forgets the plan once it is here', async () => {
  answers = [working(), working(), made(validPlan())]
  expect(await ask()).toEqual({ plan: validPlan() })
  expect(calls[0]?.body).toEqual(JSON.parse(JSON.stringify({ request: planRequest(context) })))
  expect(methods()).toEqual(['POST /sync/plans', 'GET /sync/plans', 'GET /sync/plans', 'DELETE /sync/plans?id=a'])
})

test("what's wrong with a plan goes back without names, and a better one is taken", async () => {
  answers = [working(), made(badPlan()), working(1), made(validPlan(), 2)]
  expect(await ask()).toEqual({ plan: validPlan() })
  const errors = checkPlan(badPlan(), hideNames(context))
  expect(errors).not.toEqual([])
  expect(calls[2]).toEqual({ method: 'POST', url: '/sync/plans/errors', body: { id: 'a', round: 1, errors } })
})

test('a reply that is not a plan goes back too', async () => {
  answers = [working(), made({ weeks: 'none' }), working(1), made(validPlan(), 2)]
  expect(await ask()).toEqual({ plan: validPlan() })
  expect((calls[2]?.body as { errors: unknown[] }).errors.length).toBeGreaterThan(0)
})

test('a lost connection in between is no problem', async () => {
  answers = [working(), new TypeError('Failed to fetch'), [502, {}], made(badPlan()), new TypeError('Failed to fetch'), made(badPlan()), working(1), made(validPlan(), 2)]
  expect(await ask()).toEqual({ plan: validPlan() })
  expect(methods().filter(call => call === 'POST /sync/plans/errors')).toHaveLength(2)
})

test('after five minutes without the server it gives up', async () => {
  answers = [working(), new TypeError('Failed to fetch')]
  const start = Date.now()
  expect(await ask()).toMatchObject({ error: { reason: 'offline' } })
  // They can go on with it later
  expect(methods()).not.toContain('DELETE /sync/plans?id=a')
  expect(Date.now() - start).toBeLessThan(6 * 60_000)
})

test.each([
  ['signed out', [401, { error: 'Sign in first' }], { reason: 'signIn' }],
  ['one is being made', [409, { error: 'A plan is being made already' }], { reason: 'busy' }],
  ['too many plans', [429, { error: 'Wait', until: '2027-01-11T09:00:00.000Z' }], { reason: 'later', until: new Date('2027-01-11T09:00:00.000Z') }],
  ['no connection', new TypeError('Failed to fetch'), { reason: 'offline' }],
  ['a failure on the server', [500, { error: 'Something went wrong', reference: '7F3-K2Q' }], { reason: 'offline', cause: { reference: '7F3-K2Q' } }],
  ['a wrong request', [400, { error: 'request.goal is missing' }], { message: 'request.goal is missing' }]
] as Array<[string, [number, object] | Error, object]>)("%s: it doesn't start", async (_, answer, error) => {
  answers = [answer]
  expect(await ask()).toMatchObject({ error })
  expect(calls).toHaveLength(1)
})

test('a server without a planner gives nothing', async () => {
  answers = [[404, { error: 'Not found' }]]
  expect(await ask()).toEqual({ plan: null })
})

test.each([
  ['no plan passed', { status: 'failed', id: 'a', round: 2, reason: 'checks' }, { reason: 'checks' }],
  ['the model failed', { status: 'failed', id: 'a', round: 0, reason: 'refusal' }, { message: 'No plan: refusal' }],
  ['the server started again', { status: 'none' }, { reason: 'gone' }],
  ['another device asked', { status: 'working', id: 'b', round: 0 }, { reason: 'gone' }]
])('%s: it ends', async (_, state, error) => {
  answers = [working(), state]
  expect(await ask()).toMatchObject({ error })
})

test('when they stop it, the server hears that too', async () => {
  answers = [working()]
  const controller = new AbortController()
  setTimeout(() => { controller.abort() }, 10_000)
  expect(await ask(controller.signal)).toMatchObject({ error: { name: 'AbortError' } })
  expect(calls.at(-1)).toMatchObject({ method: 'DELETE', url: '/sync/plans?id=a' })
})

test('when they leave, the server goes on, and later they get that plan without asking again', async () => {
  answers = [working()]
  const controller = new AbortController()
  const onStarted = vi.fn()
  setTimeout(() => { controller.abort(new Paused()) }, 10_000)
  expect(await ask(controller.signal, { onStarted })).toMatchObject({ error: expect.any(Paused) as Paused })
  expect(onStarted).toHaveBeenCalledWith('a')
  expect(methods()).not.toContain('DELETE /sync/plans?id=a')

  calls = []
  answers = [made(validPlan())]
  expect(await ask(undefined, { id: 'a' })).toEqual({ plan: validPlan() })
  expect(methods()).toEqual(['GET /sync/plans', 'DELETE /sync/plans?id=a'])
})
