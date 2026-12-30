import { expect, test } from 'vitest'
import { buildPlanContext } from '../buildPlanContext.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, validPlan } from '../fixture.ts'
import { checkPlan } from './checkPlan.ts'
import { checkPlanByRule } from './checkPlanByRule.ts'
import { dayOf, itemOf } from './checkWith.ts'
import { PLAN_RULES } from './planRules.ts'

const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })

test('the valid plan passes every rule', () => {
  expect(checkPlan(validPlan(), context)).toEqual([])
})

test('every rule is listed by its name, and checkPlan has all their errors in that order', () => {
  const plan = validPlan()
  itemOf(plan, 0, 0, 0).weight = { amount: 167.5, unit: 'lbs' }
  dayOf(plan, 0, 0).dayOfWeek = 9
  const byRule = checkPlanByRule(plan, context)
  expect(Object.keys(byRule)).toEqual(Object.keys(PLAN_RULES))
  expect(byRule.weekdaysAreValid).toHaveLength(1)
  expect(byRule.weightsFitEquipment).toHaveLength(1)
  expect(checkPlan(plan, context)).toEqual(Object.values(byRule).flat())
})

test("what isn't a plan is one error, not a crash", () => {
  const error = { path: '', message: "it doesn't have the shape of a plan: weeks, with days, with exercises" }
  expect(checkPlan(null, context)).toEqual([error])
  expect(checkPlanByRule({ summary: '' }, context)).toEqual({ hasPlanShape: [error] })
  expect(checkPlan({ summary: '', weeks: [] }, context)).toMatchObject([{ path: 'weeks' }])
})
