import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { buildPlanContext } from '../../../../core/src/planner/buildPlanContext'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, validPlan } from '../../../../core/src/planner/fixture'
import { askPlanner } from './askPlanner'
import { askServerPlanner } from './askServerPlanner'

vi.mock('./askServerPlanner', () => ({ askServerPlanner: vi.fn() }))

const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubEnv('VITE_SYNC_SERVER', '')
})
afterEach(() => { vi.useRealTimers() })

test("the server's planner makes it", async () => {
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  const plan = validPlan()
  vi.mocked(askServerPlanner).mockResolvedValueOnce(plan)
  const { signal } = new AbortController()
  expect(await askPlanner(context, signal)).toEqual({ plan })
  expect(askServerPlanner).toHaveBeenCalledWith('/sync', context, signal, undefined)
})

test.each(['', '/sync'])('without a planner at "%s", an example comes after a while', async address => {
  vi.stubEnv('VITE_SYNC_SERVER', address)
  vi.mocked(askServerPlanner).mockResolvedValueOnce(null)
  const asked = askPlanner(context, new AbortController().signal)
  await vi.runAllTimersAsync()
  expect(await asked).toMatchObject({ isExample: true, plan: { summary: expect.stringMatching(/^This one is made up/) as string } })
})

test('stopping it ends the wait at once', async () => {
  const controller = new AbortController()
  const asked = askPlanner(context, controller.signal)
  controller.abort()
  await expect(asked).rejects.toThrow()
  expect(vi.getTimerCount()).toBe(0)
  await expect(askPlanner(context, controller.signal)).rejects.toThrow()
})
