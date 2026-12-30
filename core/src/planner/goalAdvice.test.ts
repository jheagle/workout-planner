import { expect, test } from 'vitest'
import type { GymProfile, SetWeight } from '../gym/types.ts'
import { buildPlanContext } from './buildPlanContext.ts'
import { checkGoal } from './checks/checkGoal.ts'
import { equipmentId, fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureToday, fixtureWorkout } from './fixture.ts'
import { goalAdvice } from './goalAdvice.ts'
import type { Goal } from './types.ts'

const lbs = (amount: number): SetWeight => ({ amount, unit: 'lbs' })

/** The bench is 165 x 5 now, a max of about 192.5. A week adds 2%, so 4 weeks reach about 207.9: 178.2 for 5 reps. */
const contextOf = (goal: Partial<Goal>, profile: Partial<GymProfile> = {}, rows = fixtureRows()) =>
  buildPlanContext({ goal: { ...fixtureGoal(), ...goal }, profile: { ...fixtureProfile(), ...profile }, rows, today: fixtureToday() })
const advise = (...from: Parameters<typeof contextOf>) => goalAdvice(contextOf(...from))

test('a goal within reach, or without history to judge it by, needs no advice', () => {
  expect(advise({})).toBeNull()
  expect(advise({ exerciseId: fixtureId('pullup'), weight: lbs(25) })).toBeNull()
  expect(advise({ exerciseId: fixtureId('treadmill-sprint') })).toBeNull()
})

test('a goal that needs more weeks: how many, and what this plan can reach', () => {
  // 190 x 5 needs about 221.7, 15% more: 8 weeks
  expect(advise({ weight: lbs(190) })).toEqual({ weeks: 8, weight: lbs(175), isMilestone: true })
})

test('what it suggests passes the goal check, and a week less or a step more does not', () => {
  const advice = advise({ weight: lbs(190) })
  const errors = (goal: Partial<Goal>) => { const context = contextOf(goal); return checkGoal(context.goal, context) }
  expect(errors({ weight: lbs(190), weeks: advice?.weeks ?? 0 })).toEqual([])
  expect(errors({ weight: lbs(190), weeks: 7 })).toHaveLength(1)
  expect(errors({ weight: advice?.weight ?? lbs(0) })).toEqual([])
  expect(errors({ weight: lbs(180) })).toHaveLength(1)
})

test('a goal that even the longest plan cannot reach only gets a milestone', () => {
  expect(advise({ weight: lbs(225) })).toEqual({ weeks: null, weight: lbs(175), isMilestone: true })
  // 12 weeks reach about 238.7: 204.6 for 5 reps
  expect(advise({ weight: lbs(225), weeks: 12 })).toEqual({ weeks: null, weight: lbs(200), isMilestone: true })
})

test('the weight is one the equipment can make, in its own unit', () => {
  // 178.2 lbs is 80.8 kg, and the nearest step (82.5) would be too much
  expect(advise({ weight: lbs(225) }, { equipment: { ...fixtureProfile().equipment, barbell: { unit: 'kg', min: 20, step: 2.5 } } })?.weight)
    .toEqual({ amount: 80, unit: 'kg' })
})

test('steps too big for the weeks give no milestone', () => {
  const profile = { equipment: { ...fixtureProfile().equipment, barbell: { unit: 'lbs' as const, min: 45, step: 40 } } }
  expect(advise({ weight: lbs(225) }, profile)).toEqual({ weeks: null, weight: lbs(165), isMilestone: false })
})

test('no weight when even the lightest is out of reach', () => {
  expect(advise({ weight: lbs(225) }, { equipment: { ...fixtureProfile().equipment, barbell: { unit: 'lbs', min: 185, step: 10 } } }))
    .toEqual({ weeks: null, weight: null, isMilestone: false })
})

test('a cut takes longer', () => {
  // 180 x 5 needs about 9% more: 5 weeks, but in a cut a week only adds 0.5%
  expect(advise({ weight: lbs(180) })?.weeks).toBe(5)
  expect(advise({ weight: lbs(180) }, { phases: [{ phase: 'cut', from: '2026-11-01' }] })).toEqual({ weeks: null, weight: lbs(165), isMilestone: false })
})

test('weight on a belt comes on top of the bodyweight', () => {
  const rows = fixtureRows()
  rows.exercises.push({ _id: fixtureId('dips'), name: 'Dips' })
  rows.exerciseEquipment.push({ exercise_id: fixtureId('dips'), equipment_id: equipmentId('dip_bars') })
  rows.workouts.push(fixtureWorkout('dips', { date: '2026-11-23', sets: 2, reps: 5, weight: '20', unit: 'lbs' }))
  const profile: Partial<GymProfile> = {
    bodyweight: lbs(180),
    equipment: { ...fixtureProfile().equipment, dip_bars: {} },
    addedWeight: { [fixtureId('dips')]: { equipment: 'dip_belt', name: 'dip belt', unit: 'lbs', min: 5, step: 5 } }
  }
  // 200 in all for 5 reps now, 216 in 4 weeks: 36 on the belt
  expect(advise({ exerciseId: fixtureId('dips'), weight: lbs(90) }, profile, rows)).toEqual({ weeks: null, weight: lbs(35), isMilestone: true })
})
