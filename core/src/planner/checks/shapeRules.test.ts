import { describe, expect, test } from 'vitest'
import { fixtureId, validPlan } from '../fixture.ts'
import { checkWith, dayOf } from './checkWith.ts'
import { daysAreTrainingDays } from './daysAreTrainingDays.ts'
import { daysFitTheWeek } from './daysFitTheWeek.ts'
import { daysHaveExercises } from './daysHaveExercises.ts'
import { goalLiftFirst } from './goalLiftFirst.ts'
import { mustIncludesEveryWeek } from './mustIncludesEveryWeek.ts'
import { sessionsFitTheTime } from './sessionsFitTheTime.ts'
import { sessionsStartRight } from './sessionsStartRight.ts'
import type { ProposedPlan } from './types.ts'
import { weekdaysAreValid } from './weekdaysAreValid.ts'
import { weeksAreNumbered } from './weeksAreNumbered.ts'
import { weeksMatchGoal } from './weeksMatchGoal.ts'

const firstExercise = fixtureId('pullup')

/** The valid plan with every day's exercises in another order: [2, 0, 1] puts the last one first. */
const reordered = (order: number[]): ProposedPlan => {
  const plan = validPlan()
  for (const day of plan.weeks.flatMap(({ days }) => days)) day.exercises = order.flatMap(index => day.exercises[index] ?? [])
  return plan
}

test('the valid plan passes them all', () => {
  const profile = { firstExercise, mustInclude: [fixtureId('squat')], trainingDays: [1, 3, 5] }
  for (const rule of [weeksMatchGoal, weeksAreNumbered, daysFitTheWeek, weekdaysAreValid, daysAreTrainingDays, daysHaveExercises, sessionsStartRight, goalLiftFirst, sessionsFitTheTime, mustIncludesEveryWeek]) {
    expect(checkWith(rule, { plan: reordered([2, 0, 1]), profile })).toEqual([])
  }
})

test('as many weeks as the goal, numbered from 1', () => {
  const plan = validPlan()
  plan.weeks.pop()
  expect(checkWith(weeksMatchGoal, { plan })).toEqual([{ path: 'weeks', message: 'has 3 weeks; the goal is 4 weeks' }])
  plan.weeks.shift()
  expect(checkWith(weeksAreNumbered, { plan })).toEqual([{ path: 'weeks[0].week', message: 'should be 1' }, { path: 'weeks[1].week', message: 'should be 2' }])
})

describe('days', () => {
  test('no more than the profile allows', () => {
    expect(checkWith(daysFitTheWeek, { profile: { daysPerWeek: 2 } })[0]).toEqual({ path: 'weeks[0].days', message: 'has 3 training days; at most 2' })
  })

  test('each on its own weekday, 1 to 7', () => {
    const plan = validPlan()
    dayOf(plan, 0, 1).dayOfWeek = 1
    dayOf(plan, 1, 2).dayOfWeek = 8
    expect(checkWith(weekdaysAreValid, { plan })).toEqual([
      { path: 'weeks[0].days[1].dayOfWeek', message: 'day 1 is already in this week' },
      { path: 'weeks[1].days[2].dayOfWeek', message: 'must be 1 (Monday) to 7 (Sunday)' }
    ])
  })

  test('only on the training days, when the profile names them', () => {
    const errors = checkWith(daysAreTrainingDays, { profile: { trainingDays: [1, 3] } })
    expect(errors.map(({ path }) => path)).toEqual([0, 1, 2, 3].map(week => `weeks[${String(week)}].days[2].dayOfWeek`))
    expect(errors[0]?.message).toBe("Friday isn't a training day; train on Monday and Wednesday")
  })

  test('at least one exercise', () => {
    const plan = validPlan()
    dayOf(plan, 2, 0).exercises = []
    expect(checkWith(daysHaveExercises, { plan })).toEqual([{ path: 'weeks[2].days[0].exercises', message: 'a training day needs at least one exercise' }])
    expect(checkWith(sessionsStartRight, { plan, profile: { firstExercise } })).toHaveLength(11)
  })

  test('a session fits its time', () => {
    // 9 sets: 10 + 22.5 minutes (the taper week's 6 sets fit)
    const errors = checkWith(sessionsFitTheTime, { profile: { sessionMinutes: 30 } })
    expect(errors).toHaveLength(9)
    expect(errors[0]).toEqual({ path: 'weeks[0].days[0].exercises', message: '9 sets take about 32.5 minutes; the session is 30' })
  })
})

test('every session starts with the first exercise', () => {
  const errors = checkWith(sessionsStartRight, { profile: { firstExercise } })
  expect(errors).toHaveLength(12)
  expect(errors[0]).toEqual({ path: 'weeks[0].days[0].exercises[0]', message: 'every session starts with Pull-up' })
})

describe('the goal lift comes first in its session', () => {
  test('nothing goes before it', () => {
    const plan = validPlan()
    dayOf(plan, 0, 0).exercises.reverse()
    expect(checkWith(goalLiftFirst, { plan })).toEqual([{
      path: 'weeks[0].days[0].exercises[2]', message: 'Barbell bench press (the goal lift) comes first in its session; nothing before it tires the same muscles'
    }])
  })

  test("but the profile's first exercise, a warm-up", () => {
    // Pull-ups, squat, then bench: the squat is the problem
    const errors = checkWith(goalLiftFirst, { plan: reordered([2, 1, 0]), profile: { firstExercise } })
    expect(errors).toHaveLength(12)
    expect(errors[0]?.message).toBe('Barbell bench press (the goal lift) comes first in its session, after Pull-up only; nothing before it tires the same muscles')
  })
})

test('must-include exercises are in every week', () => {
  const plan = validPlan()
  for (const day of [0, 1, 2]) dayOf(plan, 2, day).exercises.pop()
  expect(checkWith(mustIncludesEveryWeek, { plan, profile: { mustInclude: [fixtureId('pullup')] } })).toEqual([{ path: 'weeks[2].days', message: 'must include Pull-up every week' }])
})
