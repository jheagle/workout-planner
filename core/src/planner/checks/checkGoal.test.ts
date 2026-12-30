import { expect, test } from 'vitest'
import type { GymProfile } from '../../gym/types.ts'
import type { WeightUnit } from '../../units/types.ts'
import { buildPlanContext } from '../buildPlanContext.ts'
import { equipmentId, fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureToday } from '../fixture.ts'
import type { Goal } from '../types.ts'
import { checkGoal } from './checkGoal.ts'

const check = (goal: Partial<Goal> = {}, profile: Partial<GymProfile> = {}) => {
  const whole = { ...fixtureGoal(), ...goal }
  return checkGoal(whole, buildPlanContext({ goal: whole, profile: { ...fixtureProfile(), ...profile }, rows: fixtureRows(), today: fixtureToday() }))
}

const paths = (errors: ReturnType<typeof checkGoal>) => errors.map(({ path }) => path)

test('a realistic goal on an exercise the gym allows passes', () => {
  expect(check()).toEqual([])
})

test("an exercise the gym can't do, and weeks, reps or weight out of range", () => {
  const goal = { exerciseId: fixtureId('treadmill-sprint'), weight: { amount: 0, unit: 'stone' as WeightUnit }, reps: 25, weeks: 2 }
  expect(paths(check(goal))).toEqual(['goal.exerciseId', 'goal.weeks', 'goal.reps', 'goal.weight'])
})

test('a start date that is not one, or in the past', () => {
  expect(check({ startDate: '2026-11-26' })).toEqual([])
  expect(check({ startDate: '2026-11-25' })).toEqual([{ path: 'goal.startDate', message: '2026-11-25 is in the past; today is 2026-11-26' }])
  expect(check({ startDate: '2027-02-30' })).toEqual([{ path: 'goal.startDate', message: 'must be a date as YYYY-MM-DD' }])
})

test('a goal too far above the estimated max for its weeks', () => {
  // 225 x 5 needs about 262; 192.5 now, 4 weeks reach about 208
  const errors = check({ weight: { amount: 225, unit: 'lbs' } })
  expect(paths(errors)).toEqual(['goal'])
  expect(errors[0]?.message).toMatch(/about 262\.5 lbs.*192\.5.*about 207\.9/)
})

test('the pace depends on the phase: a cut climbs slowly', () => {
  expect(check({}, { phases: [{ phase: 'cut', from: '2026-11-01' }] })[0]?.message).toMatch(/4 weeks \(all cut\) can realistically reach about 196\.4/)
  // 180 x 5 needs about 210: out of reach in maintain (about 207.9), in reach in a bulk (about 211.8)
  const weight: Goal['weight'] = { amount: 180, unit: 'lbs' }
  expect(paths(check({ weight }))).toEqual(['goal'])
  expect(check({ weight }, { phases: [{ phase: 'bulk', from: '2026-11-01' }] })).toEqual([])
  // Weeks from November 30: two of maintain, then the cut
  expect(check({ weight }, { phases: [{ phase: 'cut', from: '2026-12-14' }] })[0]?.message).toContain('4 weeks (2 maintain, 2 cut)')
})

test('a goal with no history to estimate from is not judged on pace', () => {
  expect(check({ exerciseId: fixtureId('pullup'), weight: { amount: 25, unit: 'lbs' }, reps: 8, weeks: 6 })).toEqual([])
})

test('no goal on an assisted machine', () => {
  const rows = fixtureRows()
  rows.exercises.push({ _id: fixtureId('assisted'), name: 'Assisted pull-up' })
  rows.exerciseEquipment.push({ exercise_id: fixtureId('assisted'), equipment_id: equipmentId('assisted_machine') })
  const profile = { ...fixtureProfile(), equipment: { assisted_machine: { unit: 'lbs' as const, min: 10, step: 10, assisted: true } } }
  const goal: Goal = { exerciseId: fixtureId('assisted'), weight: { amount: 20, unit: 'lbs' }, reps: 8, weeks: 6 }
  expect(checkGoal(goal, buildPlanContext({ goal, profile, rows, today: fixtureToday() }))).toEqual([{
    path: 'goal.exerciseId', message: 'Assisted pull-up is assisted (less weight is harder); a goal is a lift that adds weight'
  }])
})
