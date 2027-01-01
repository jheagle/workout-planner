import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { examplePlan } from '../../../../core/src/madePlan/examplePlan'
import type { SetWeight } from '../../../../core/src/gym/types'
import { testEntry } from '../../test/testEntry'
import { testShared } from '../../test/testShared'
import { saveEntry } from '../entries/saveEntry'
import { fetchSharedData } from '../shared/fetchSharedData'
import { forgetStore, userStore } from '../store/userStore'
import { savePreferredUnit } from '../units/savePreferredUnit'
import { askPlanner } from './askPlanner'
import { goOnWithPlan } from './goOnWithPlan'
import { makePlan } from './makePlan'
import { Paused } from './Paused'
import { PlannerProblem } from './PlannerProblem'
import { readMadePlan } from './readMadePlan'
import { savePlanAnswers } from './savePlanAnswers'
import { readWaitingPlan } from './waitingPlan'

vi.mock('../shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))
vi.mock('./askPlanner', () => ({ askPlanner: vi.fn() }))

const BENCH = testEntry().exercise_id
/** A Wednesday. */
const TODAY = new Date(2026, 11, 30)
const lbs = (amount: number): SetWeight => ({ amount, unit: 'lbs' })
const goalOf = (amount: number) => ({ exerciseId: BENCH, weight: lbs(amount), reps: 5, weeks: 4 })
const make = (options: Partial<Parameters<typeof makePlan>[0]> = {}) => makePlan({ today: TODAY, isOwnDecision: false, signal: new AbortController().signal, ...options })
const kept = async () => readMadePlan(await userStore())

beforeEach(async () => {
  forgetStore()
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.clear()
  savePreferredUnit('lbs')
  vi.mocked(fetchSharedData).mockResolvedValue({ ...testShared, equipment: testShared.equipment.map(one => ({ ...one, key: 'barbell' })) })
  vi.mocked(askPlanner).mockReset().mockImplementation(context => Promise.resolve({ plan: examplePlan(context, 'Made up'), isExample: true }))
  await saveEntry(testEntry({ date: '2026-12-21', reps: 5, weight: lbs(165) }))
  await savePlanAnswers({ goal: goalOf(175), trainingDays: [1, 4], sessionMinutes: 60, equipment: { barbell: { unit: 'lbs', min: 45, step: 5 } }, avoid: [] })
})

test('a plan is made and kept, from the first training day after today', async () => {
  const result = await make()
  expect(result).toMatchObject({ madePlan: { goal: goalOf(175), made: '2026-12-30', isExample: true, schedule: [{ week: 1, startDate: '2026-12-31', kind: 'build' }, {}, {}, { week: 4, startDate: '2027-01-21', kind: 'test' }] } })
  expect({ madePlan: await kept() }).toEqual(result)
})

test('with nothing changed the kept plan is the answer, also the next day, and nobody is asked', async () => {
  const first = await make()
  expect(await make({ today: new Date(2026, 11, 31) })).toEqual(first)
  expect(askPlanner).toHaveBeenCalledTimes(1)
  expect(await make({ startDate: '2027-01-04' })).toMatchObject({ madePlan: { schedule: [{ startDate: '2027-01-04' }, {}, {}, {}] } })
  await saveEntry(testEntry({ date: '2026-12-30', reps: 5, weight: lbs(165) }))
  await make()
  expect(askPlanner).toHaveBeenCalledTimes(3)
})

test("an example that's kept isn't the answer where a server can make a real one", async () => {
  await make()
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  vi.mocked(askPlanner).mockImplementation(context => Promise.resolve({ plan: examplePlan(context, 'Real') }))
  expect(await make()).toMatchObject({ madePlan: { plan: { summary: 'Real' } } })
  await make()
  expect(askPlanner).toHaveBeenCalledTimes(2)
  vi.unstubAllEnvs()
})

test("a goal that's out of reach isn't asked for, unless they decide to. Then the plan works up to what's within reach", async () => {
  await savePlanAnswers({ goal: goalOf(190) })
  expect(await make()).toEqual({ advice: { weeks: 8, weight: lbs(175), isMilestone: true } })
  expect(askPlanner).not.toHaveBeenCalled()
  expect(await make({ isOwnDecision: true })).toMatchObject({ madePlan: { goal: goalOf(175) } })
  expect(vi.mocked(askPlanner).mock.calls[0]?.[0].goal.weight).toEqual(lbs(175))
})

test('nothing is asked for a goal whose lightest weight is out of reach, even when they go on', async () => {
  await savePlanAnswers({ goal: goalOf(225), equipment: { barbell: { unit: 'lbs', min: 185, step: 10 } } })
  expect(await make({ isOwnDecision: true })).toEqual({ advice: { weeks: null, weight: null, isMilestone: false } })
  expect(askPlanner).not.toHaveBeenCalled()
})

test("a plan that comes in after it was stopped isn't kept, and a failed one leaves the one before", async () => {
  const controller = new AbortController()
  vi.mocked(askPlanner).mockImplementationOnce(context => {
    controller.abort()
    return Promise.resolve({ plan: examplePlan(context, 'Late') })
  })
  await expect(make({ signal: controller.signal })).rejects.toThrow()
  expect(await kept()).toBeNull()

  const { madePlan } = await make() as { madePlan: unknown }
  await savePlanAnswers({ sessionMinutes: 45 })
  vi.mocked(askPlanner).mockRejectedValueOnce(new Error('No plan'))
  await expect(make()).rejects.toThrow('No plan')
  expect(await kept()).toEqual(madePlan)
})

/** Ask for a plan and leave before it's there. */
const leave = async (options: Partial<Parameters<typeof makePlan>[0]> = {}) => {
  const controller = new AbortController()
  vi.mocked(askPlanner).mockImplementationOnce((_context, _signal, waiting) => {
    waiting?.onStarted?.('a')
    const reason = new Paused()
    controller.abort(reason)
    return Promise.reject(reason)
  })
  await expect(make({ signal: controller.signal, ...options })).rejects.toThrow(Paused)
}

test('after they left, the same plan is gone on with, for the day it was asked', async () => {
  await leave()
  expect(readWaitingPlan()).toMatchObject({ id: 'a', today: '2026-12-30', isOwnDecision: false })
  // Logging something in between doesn't lose it
  await saveEntry(testEntry({ date: '2026-12-31', reps: 5, weight: lbs(165) }))
  const madePlan = await goOnWithPlan(new AbortController().signal)
  expect(madePlan).toMatchObject({ made: '2026-12-30', schedule: [{ startDate: '2026-12-31' }, {}, {}, {}] })
  expect(vi.mocked(askPlanner).mock.calls[1]?.[2]?.id).toBe('a')
  expect(vi.mocked(askPlanner).mock.calls[1]?.[0]).toMatchObject({ goal: vi.mocked(askPlanner).mock.calls[0]?.[0].goal })
  expect(await kept()).toEqual(madePlan)
  expect(readWaitingPlan()).toBeUndefined()
  expect(await goOnWithPlan(new AbortController().signal)).toBeNull()
})

test('a milestone is gone on with as it was asked', async () => {
  await savePlanAnswers({ goal: goalOf(190) })
  await leave({ isOwnDecision: true })
  expect(JSON.stringify(window.localStorage)).not.toContain('175')
  expect(await goOnWithPlan(new AbortController().signal)).toMatchObject({ goal: goalOf(175) })
})

test('asking again waits for the same one, or makes a new one when it is gone', async () => {
  await leave()
  vi.mocked(askPlanner).mockRejectedValueOnce(new PlannerProblem('offline'))
  await expect(make()).rejects.toMatchObject({ reason: 'offline' })
  expect(readWaitingPlan()?.id).toBe('a')
  vi.mocked(askPlanner).mockRejectedValueOnce(new PlannerProblem('gone'))
  await make()
  expect(vi.mocked(askPlanner).mock.calls.map(call => call[2]?.id)).toEqual([undefined, 'a', 'a', undefined])
})

test('another choice or a changed answer is not for the plan that was asked', async () => {
  await leave()
  await make({ startDate: '2027-01-04' })
  expect(vi.mocked(askPlanner).mock.calls[1]?.[2]?.id).toBeUndefined()
  await leave({ startDate: '2027-01-05' })
  await savePlanAnswers({ sessionMinutes: 45 })
  expect(readWaitingPlan()).toBeUndefined()
})
