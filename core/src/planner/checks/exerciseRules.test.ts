import { describe, expect, test } from 'vitest'
import type { GymProfile } from '../../gym/types.ts'
import { equipmentId, fixtureId, fixtureProfile, fixtureRows, validPlan } from '../fixture.ts'
import type { PlanRows } from '../types.ts'
import { assistedRepsCapped } from './assistedRepsCapped.ts'
import { checkWith, dayOf, itemOf } from './checkWith.ts'
import { exercisesAreKnown } from './exercisesAreKnown.ts'
import { repsWithinMax } from './repsWithinMax.ts'
import { setsAndRepsInRange } from './setsAndRepsInRange.ts'
import type { ProposedExercise } from './types.ts'
import { weightsFitEquipment } from './weightsFitEquipment.ts'

/** The fixture's rows with one more exercise. */
const rowsWith = (name: string, needs: string): PlanRows => {
  const rows = fixtureRows()
  rows.exercises.push({ _id: fixtureId(name), name })
  rows.exerciseEquipment.push({ exercise_id: fixtureId(name), equipment_id: equipmentId(needs) })
  return rows
}

test('the valid plan passes them all', () => {
  for (const rule of [exercisesAreKnown, setsAndRepsInRange, repsWithinMax, assistedRepsCapped, weightsFitEquipment]) {
    expect(checkWith(rule, { profile: { repMaxes: { [fixtureId('pullup')]: 10 } } })).toEqual([])
  }
})

test("only exercises from the context: not one the gym can't do, and not a no-go", () => {
  const plan = validPlan()
  itemOf(plan, 0, 0, 2).exerciseId = 'treadmill-sprint'
  expect(checkWith(exercisesAreKnown, { plan })).toEqual([{ path: 'weeks[0].days[0].exercises[2].exerciseId', message: "treadmill-sprint isn't an exercise in the context" }])
  expect(checkWith(exercisesAreKnown, { profile: { avoid: [fixtureId('squat')] } })).toHaveLength(12)
})

test('sets and reps are whole and in range, which the profile can narrow', () => {
  const plan = validPlan()
  Object.assign(itemOf(plan, 0, 0, 2), { sets: 0, reps: 2.5 })
  expect(checkWith(setsAndRepsInRange, { plan })).toEqual([
    { path: 'weeks[0].days[0].exercises[2].sets', message: 'must be a whole number from 1 to 8' },
    { path: 'weeks[0].days[0].exercises[2].reps', message: 'must be a whole number from 1 to 30' }
  ])
  // The taper week has 2 sets, so it passes
  const errors = checkWith(setsAndRepsInRange, { profile: { setsPerExercise: { min: 1, max: 2 } } })
  expect(errors).toHaveLength(27)
  expect(errors[0]).toEqual({ path: 'weeks[0].days[0].exercises[0].sets', message: 'must be a whole number from 1 to 2' })
})

test("bodyweight reps stay within the person's max: 85% of it a set with 2 or more sets", () => {
  // Pull-ups are 3 x 8 (2 x 8 in the taper): a max of 9 allows 7 a set
  const profile = { repMaxes: { [fixtureId('pullup')]: 9 } }
  const errors = checkWith(repsWithinMax, { profile })
  expect(errors).toHaveLength(12)
  expect(errors[0]).toEqual({
    path: 'weeks[0].days[0].exercises[2].reps', message: '3 x 8 Pull-up is more than the person can do (max 9 in one set); at most 7 a set with 3 sets'
  })
  // One set may go to the max, not past it
  const oneSet = (reps: number) => {
    const plan = validPlan()
    Object.assign(itemOf(plan, 0, 0, 2), { sets: 1, reps })
    return checkWith(repsWithinMax, { plan, profile }).filter(({ path }) => path.startsWith('weeks[0].days[0]')).map(({ message }) => message)
  }
  expect(oneSet(9)).toEqual([])
  expect(oneSet(10)).toEqual(["10 Pull-up is more than the person's max of 9"])
})

test('assisted work stops at the rep ceiling', () => {
  const plan = validPlan()
  const assisted = (reps: number): ProposedExercise => ({ exerciseId: 'assisted', equipmentId: 'assisted_machine', sets: 2, reps, weight: { amount: 40, unit: 'lbs' } })
  dayOf(plan, 0, 0).exercises.push(assisted(12), assisted(13))
  const profile: Partial<GymProfile> = { equipment: { ...fixtureProfile().equipment, assisted_machine: { unit: 'lbs', min: 10, step: 10, assisted: true } } }
  expect(checkWith(assistedRepsCapped, { plan, profile, rows: rowsWith('assisted', 'assisted_machine') })).toEqual([{
    path: 'weeks[0].days[0].exercises[4].reps',
    message: '13 reps of assisted is past the 12-rep ceiling for assisted work; take a step of counterweight away instead of adding reps'
  }])
})

describe('weightsFitEquipment', () => {
  test("a weight the equipment can't make names the nearest it can, also one in the wrong unit", () => {
    const plan = validPlan()
    itemOf(plan, 0, 0, 0).weight = { amount: 167.5, unit: 'lbs' }
    itemOf(plan, 0, 0, 1).weight = { amount: 102.5, unit: 'kg' }
    expect(checkWith(weightsFitEquipment, { plan })).toEqual([
      { path: 'weeks[0].days[0].exercises[0].weight', message: "the barbell can't make 167.5 lbs (lbs, from 45 in steps of 5); nearest is 170 lbs" },
      { path: 'weeks[0].days[0].exercises[1].weight', message: "the barbell can't make 102.5 kg (lbs, from 45 in steps of 5); nearest is 225 lbs" }
    ])
  })

  test('loaded exercises need their equipment and a weight; bodyweight ones take neither', () => {
    const plan = validPlan()
    Object.assign(itemOf(plan, 0, 0, 0), { weight: null, equipmentId: 'bench' })
    Object.assign(itemOf(plan, 0, 0, 2), { weight: { amount: 10, unit: 'lbs' }, equipmentId: 'barbell' })
    expect(checkWith(weightsFitEquipment, { plan })).toEqual([
      { path: 'weeks[0].days[0].exercises[0].equipmentId', message: 'should be barbell' },
      { path: 'weeks[0].days[0].exercises[0].weight', message: 'Barbell bench press needs a weight on the barbell' },
      { path: 'weeks[0].days[0].exercises[2].equipmentId', message: 'Pull-up has no loaded equipment; use null' },
      { path: 'weeks[0].days[0].exercises[2].weight', message: 'Pull-up takes no weight; use null' }
    ])
  })

  test("an exercise's own machine sets the weights, and the error names it", () => {
    const machines: GymProfile['machines'] = { [fixtureId('bench')]: { equipment: 'barbell', name: 'bench station', unit: 'lbs', min: 45, step: 10, max: 305 } }
    expect(checkWith(weightsFitEquipment, { profile: { machines } })).toContainEqual({
      path: 'weeks[1].days[0].exercises[0].weight', message: "the bench station can't make 170 lbs (lbs, from 45 in steps of 10 up to 305); nearest is 175 lbs"
    })
  })

  test('dips go at bodyweight, or with a weight the belt can make', () => {
    const profile: Partial<GymProfile> = {
      equipment: { ...fixtureProfile().equipment, dip_bars: {} },
      addedWeight: { [fixtureId('dips')]: { equipment: 'dip_belt', name: 'dip belt', unit: 'lbs', min: 5, step: 5 } }
    }
    const errors = (item: Pick<ProposedExercise, 'equipmentId' | 'weight'>) => {
      const plan = validPlan()
      dayOf(plan, 0, 0).exercises.push({ exerciseId: 'dips', sets: 2, reps: 8, ...item })
      return checkWith(weightsFitEquipment, { plan, profile, rows: rowsWith('dips', 'dip_bars') }).map(({ message }) => message)
    }
    expect(errors({ equipmentId: null, weight: null })).toEqual([])
    expect(errors({ equipmentId: 'dip_belt', weight: { amount: 45, unit: 'lbs' } })).toEqual([])
    expect(errors({ equipmentId: 'dip_belt', weight: { amount: 47, unit: 'lbs' } })).toEqual(["the dip belt can't make 47 lbs (lbs, from 5 in steps of 5); nearest is 45 lbs"])
    expect(errors({ equipmentId: null, weight: { amount: 45, unit: 'lbs' } })).toEqual(['should be dip_belt'])
    expect(errors({ equipmentId: 'dip_belt', weight: null })).toEqual(['dips needs a weight on the dip belt'])
  })
})
