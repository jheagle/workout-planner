import { expect, test } from 'vitest'
import type { Exercise, Plan, PlannedWorkout } from '../records/types.ts'
import { plannedDays } from './plannedDays.ts'

const id = (digit: string) => `${digit.repeat(8)}-1111-4111-8111-111111111111` as Exercise['_id']
const exercises: Exercise[] = [{ _id: id('a'), name: 'Squat' }, { _id: id('b'), name: 'Pull-ups' }]
const old: Plan = { _id: id('1'), created: '2026-11-01', status: 'active' }
const current: Plan = { _id: id('2'), created: '2026-12-08', status: 'active' }
const planned = (values: Partial<PlannedWorkout>): PlannedWorkout => ({
  _id: id('9'), plan_id: current._id, date: '2026-12-28', week: 3, kind: 'build', exercise_id: id('a'), sets: 3, reps: 5, order: 1, weight: '185', unit: 'lbs', ...values
})
const rows = [
  planned({ date: '2026-12-31' }),
  planned({ order: 2 }),
  { _id: id('8'), plan_id: current._id, date: '2026-12-28', week: 3, kind: 'build', exercise_id: id('b'), sets: 2, reps: 10, order: 1 } as const,
  planned({ date: '2027-01-04' }),
  planned({ date: '2026-12-21' }),
  planned({ plan_id: old._id, date: '2026-12-29' })
]

test("gives the days left of the newest active plan, with the exercises in order", () => {
  expect(plannedDays([old, current], rows, exercises, '2026-12-24')).toEqual([
    { date: '2026-12-28', week: 3, kind: 'build', exercises: [{ exercise_id: id('b'), name: 'Pull-ups', sets: 2, reps: 10 }, { exercise_id: id('a'), name: 'Squat', sets: 3, reps: 5, weight: '185', unit: 'lbs' }] },
    { date: '2026-12-31', week: 3, kind: 'build', exercises: [{ exercise_id: id('a'), name: 'Squat', sets: 3, reps: 5, weight: '185', unit: 'lbs' }] },
    { date: '2027-01-04', week: 3, kind: 'build', exercises: [{ exercise_id: id('a'), name: 'Squat', sets: 3, reps: 5, weight: '185', unit: 'lbs' }] }
  ])
  expect(plannedDays([current], rows, [], '2027-01-04')).toMatchObject([{ exercises: [{ name: 'Unknown exercise' }] }])
})

test('the days of an example say so', () => {
  expect(plannedDays([{ ...current, is_example: true }], rows, exercises, '2027-01-04')).toMatchObject([{ isExample: true }])
})

test('gives nothing without an active plan', () => {
  expect(plannedDays([], rows, exercises, '2026-12-24')).toEqual([])
  expect(plannedDays([{ ...current, status: 'replaced' }], rows, exercises, '2026-12-24')).toEqual([])
})
