import { expect, test } from 'vitest'
import { buildPlanContext } from '../planner/buildPlanContext.ts'
import { checkPlanByRule } from '../planner/checks/checkPlanByRule.ts'
import { fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureToday } from '../planner/fixture.ts'
import { examplePlan } from './examplePlan.ts'

const contextOf = (goal = fixtureGoal()) => buildPlanContext({
  goal,
  profile: { ...fixtureProfile(), trainingDays: [1, 3, 5] },
  rows: fixtureRows(),
  today: fixtureToday()
})

/** The rules about what was asked for. An example doesn't have to pass the others. */
const ASKED_FOR = ['weeksMatchGoal', 'weeksAreNumbered', 'daysFitTheWeek', 'daysAreTrainingDays', 'goalLiftFirst', 'exercisesAreKnown', 'setsAndRepsInRange', 'weightsFitEquipment', 'lighterWeeksAreLighter', 'weightsRiseGradually', 'lastWeekTestsGoal']

test.each([4, 8, 12])('an example of %i weeks has the goal, the days and the weights that were asked for', weeks => {
  const context = contextOf({ ...fixtureGoal(), weeks })
  const errors = checkPlanByRule(examplePlan(context, 'Made up'), context)
  expect(ASKED_FOR.filter(rule => errors[rule]?.length !== 0)).toEqual([])
})

test('the goal lift climbs to its weight, and what they did last time comes along', () => {
  const { summary, weeks } = examplePlan(contextOf(), 'Made up')
  expect(summary).toBe('Made up')
  expect(weeks.map(({ days }) => days[0]?.exercises[0]?.weight?.amount)).toEqual([165, 170, 170, 175])
  expect(new Set(weeks[0]?.days[0]?.exercises.map(({ exerciseId }) => exerciseId))).toEqual(new Set(['bench', 'squat', 'pullup']))
})

test('its days are in the order they come', () => {
  const context = contextOf({ ...fixtureGoal(), startDate: '2026-12-02' })
  expect(examplePlan(context, '').weeks[0]?.days.map(({ dayOfWeek }) => dayOfWeek)).toEqual([3, 5, 1])
})

test('there is none for a lift this gym has no equipment for', () => {
  expect(() => examplePlan(contextOf({ ...fixtureGoal(), exerciseId: fixtureId('treadmill-sprint') }), '')).toThrow()
})
