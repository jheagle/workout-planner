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
import { makePlan } from './makePlan'
import { readMadePlan } from './readMadePlan'
import { savePlanAnswers } from './savePlanAnswers'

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
