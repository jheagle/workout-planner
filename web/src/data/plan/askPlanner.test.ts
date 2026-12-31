import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { buildPlanContext } from '../../../../core/src/planner/buildPlanContext'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday } from '../../../../core/src/planner/fixture'
import { askPlanner } from './askPlanner'

const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

test('until the server can make plans, an example comes after a while', async () => {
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
