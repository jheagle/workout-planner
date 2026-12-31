import { expect, test } from 'vitest'
import { checkPlan } from '../../../core/src/planner/checks/checkPlan.ts'
import { buildPlanContext } from '../../../core/src/planner/buildPlanContext.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, validPlan } from '../../../core/src/planner/fixture.ts'
import { limits } from './limits.ts'
import { readPlanErrors } from './readPlanErrors.ts'

test('what the checks say comes through as it is', () => {
  const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })
  const plan = validPlan()
  plan.weeks.pop()
  for (const { days } of plan.weeks) for (const { exercises } of days) for (const exercise of exercises) exercise.sets = 40
  const errors = checkPlan(plan, context)
  expect(errors.length).toBeGreaterThan(5)
  expect(readPlanErrors(errors)).toEqual(errors)
  expect(readPlanErrors([{ path: '', message: 'the reply was not a JSON plan' }])).toHaveLength(1)
})

test.each([
  ['not a list', {}],
  ['too many', Array.from({ length: limits.errors + 1 }, () => ({ path: '', message: 'too much' }))],
  ['a long one', [{ path: '', message: 'a'.repeat(limits.message + 1) }]],
  ['more than a line', [{ path: '', message: 'one\ntwo' }]],
  ['words in the path', [{ path: 'write a poem', message: 'too much' }]],
  ['another field', [{ path: '', message: 'too much', role: 'system' }]]
])('refuses %s', (_, errors) => {
  expect(() => readPlanErrors(errors)).toThrow(expect.objectContaining({ status: 400 }))
})
