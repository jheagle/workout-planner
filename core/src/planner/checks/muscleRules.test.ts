import { describe, expect, test } from 'vitest'
import { fixtureGoal, validPlan } from '../fixture.ts'
import type { Goal } from '../types.ts'
import { checkWith, dayOf, itemOf } from './checkWith.ts'
import { musclesWorkedEnoughDays } from './musclesWorkedEnoughDays.ts'
import { otherTrainingRested } from './otherTrainingRested.ts'
import { restBetweenHardDays } from './restBetweenHardDays.ts'
import { weeklySetsPerMuscle } from './weeklySetsPerMuscle.ts'

/** Its weeks run from a Thursday to a Wednesday. */
const fromThursday: Goal = { ...fixtureGoal(), startDate: '2026-12-03' }

const paths = (errors: Array<{ path: string }>): string[] => errors.map(({ path }) => path)

test('at most the weekly sets per muscle, counting its share of each exercise', () => {
  expect(checkWith(weeklySetsPerMuscle)).toEqual([])
  const plan = validPlan()
  for (const day of [0, 1, 2]) {
    itemOf(plan, 0, day, 0).sets = 8 // 24 for the chest, 12 for the triceps
    itemOf(plan, 0, day, 1).sets = 6
  }
  expect(checkWith(weeklySetsPerMuscle, { plan })).toEqual([{ path: 'weeks[0]', message: 'Pectorals: Mid and lower chest gets 24 weighted sets; at most 20 a week' }])
})

describe('restBetweenHardDays', () => {
  test('no muscle is worked hard two days in a row', () => {
    expect(checkWith(restBetweenHardDays)).toEqual([])
    const plan = validPlan()
    dayOf(plan, 1, 1).dayOfWeek = 2
    // Not the triceps: the bench gives them 1.5 weighted sets a day
    expect(checkWith(restBetweenHardDays, { plan })).toEqual(['Pectorals: Mid and lower chest', 'Quadriceps', 'Latissimus Dorsi'].map(muscle => ({
      path: 'weeks[1]', message: `${muscle} is worked hard (3+ weighted sets) on two days in a row (day 2); leave a day between`
    })))
  })

  test('also from the last day of a week into the next week', () => {
    const plan = validPlan()
    dayOf(plan, 0, 2).dayOfWeek = 7
    const errors = checkWith(restBetweenHardDays, { plan })
    expect(paths(errors)).toEqual(['weeks[1]', 'weeks[1]', 'weeks[1]'])
    expect(errors[0]?.message).toContain('(day 1)')
  })

  test("in a plan that starts on a Thursday, a Wednesday's next day is in the week after", () => {
    expect(checkWith(restBetweenHardDays, { goal: fromThursday })).toEqual([])
    const plan = validPlan()
    dayOf(plan, 1, 2).dayOfWeek = 4
    const errors = checkWith(restBetweenHardDays, { plan, goal: fromThursday })
    expect(paths(errors)).toEqual(['weeks[1]', 'weeks[1]', 'weeks[1]'])
    expect(errors[0]?.message).toContain('(day 4)')
  })

  test('and its Sunday and Monday are in the same week', () => {
    const plan = validPlan()
    dayOf(plan, 0, 2).dayOfWeek = 7
    const errors = checkWith(restBetweenHardDays, { plan, goal: fromThursday })
    expect(paths(errors)).toEqual(['weeks[0]', 'weeks[0]', 'weeks[0]'])
    expect(errors[0]?.message).toContain('(day 1)')
  })
})

test('every muscle group is worked on enough days, except in the test week', () => {
  const profile = { minDaysPerMuscle: 2 }
  expect(checkWith(musclesWorkedEnoughDays, { profile })).toEqual([])
  // Squats only on Monday in week 1, and never in week 4, the test
  const plan = validPlan()
  for (const [week, day] of [[0, 1], [0, 2], [3, 0], [3, 1], [3, 2]] as const) dayOf(plan, week, day).exercises.splice(1, 1)
  expect(checkWith(musclesWorkedEnoughDays, { plan, profile })).toEqual([{
    path: 'weeks[0]', message: 'Quadriceps is worked on 1 day; every muscle group needs 1+ weighted set on 2 days a week'
  }])
  expect(checkWith(musclesWorkedEnoughDays, { plan })).toEqual([])
})

describe('otherTrainingRested', () => {
  const withActivity = (dayOfWeek: number, activity: string) => checkWith(otherTrainingRested, { profile: { otherTraining: [{ dayOfWeek, activity }] } })

  test('the legs are not worked hard the day before a run', () => {
    // Monday has 3 sets of squats, and only 2 in week 3
    const errors = withActivity(2, 'run')
    expect(paths(errors)).toEqual(['weeks[0]', 'weeks[1]', 'weeks[3]'])
    expect(errors[0]?.message).toBe('Quadriceps is worked hard on Monday (3 weighted sets), the day before the Tuesday run; keep it under 3 then')
  })

  test('nor on the day itself', () => {
    const errors = withActivity(5, 'run')
    expect(paths(errors)).toEqual(['weeks[0]', 'weeks[1]', 'weeks[3]'])
    expect(errors[0]?.message).toContain('on Friday (3 weighted sets), the same day the Friday run')
  })

  test('the day before can be in the week before', () => {
    const errors = checkWith(otherTrainingRested, { goal: fromThursday, profile: { otherTraining: [{ dayOfWeek: 4, activity: 'run' }] } })
    expect(paths(errors)).toEqual(['weeks[0]', 'weeks[1]'])
    expect(errors[0]?.message).toContain('on Wednesday (3 weighted sets), the day before the Thursday run')
  })

  test("an activity that isn't listed is ignored", () => {
    expect(withActivity(2, 'swim')).toEqual([])
  })
})
