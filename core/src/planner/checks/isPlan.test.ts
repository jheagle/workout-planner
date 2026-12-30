import { expect, test } from 'vitest'
import { validPlan } from '../fixture.ts'
import { isPlan } from './isPlan.ts'

const item = { exerciseId: 'bench', equipmentId: 'barbell', sets: 3, reps: 5, weight: { amount: 100, unit: 'lbs' } }
const planOf = (exercise: unknown) => ({ summary: '', weeks: [{ week: 1, days: [{ dayOfWeek: 1, exercises: [exercise] }] }] })

test('a plan, also a bad one: the numbers are up to the rules', () => {
  expect(isPlan(validPlan())).toBe(true)
  expect(isPlan(planOf(item))).toBe(true)
  expect(isPlan(planOf({ ...item, sets: 2.5, reps: -1 }))).toBe(true)
  expect(isPlan({ summary: '', weeks: [] })).toBe(true)
})

test('not a plan: a part is missing or of another type', () => {
  for (const value of [null, undefined, 'plan', [], {}, { summary: '' }, { weeks: [] }, { summary: '', weeks: {} }]) expect(isPlan(value)).toBe(false)
  expect(isPlan({ summary: '', weeks: [{ week: 1 }] })).toBe(false)
  expect(isPlan({ summary: '', weeks: [{ week: 1, days: [{ dayOfWeek: 1 }] }] })).toBe(false)
  for (const change of [{ exerciseId: 1 }, { equipmentId: undefined }, { sets: '3' }, { reps: null }, { weight: undefined }, { weight: { amount: 5 } }, { weight: { amount: 5, unit: 'stone' } }]) {
    expect(isPlan(planOf({ ...item, ...change }))).toBe(false)
  }
})
