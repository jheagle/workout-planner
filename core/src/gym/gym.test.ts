import { describe, expect, test } from 'vitest'
import type { ExerciseId } from '../records/types.ts'
import { canMake } from './canMake.ts'
import { isAssisted } from './isAssisted.ts'
import { isLoaded } from './isLoaded.ts'
import { loadFor } from './loadFor.ts'
import { roundToEquipment } from './roundToEquipment.ts'
import type { GymProfile, LoadSteps } from './types.ts'

const barbell: LoadSteps = { unit: 'lbs', min: 45, step: 5 }
const dumbbells: LoadSteps = { unit: 'kg', min: 2.5, step: 2.5, max: 40 }

test('equipment with a step takes a weight; a bench does not', () => {
  expect(isLoaded(barbell)).toBe(true)
  expect(isLoaded({})).toBe(false)
  expect(isLoaded(undefined)).toBe(false)
})

test('only equipment marked assisted has a weight that helps', () => {
  expect(isAssisted({ unit: 'lbs', min: 10, step: 10, assisted: true })).toBe(true)
  expect(isAssisted(barbell)).toBe(false)
  expect(isAssisted(null)).toBe(false)
})

describe('roundToEquipment', () => {
  test('rounds to the nearest step from the lightest', () => {
    expect(roundToEquipment({ amount: 137, unit: 'lbs' }, barbell)).toEqual({ amount: 135, unit: 'lbs' })
    expect(roundToEquipment({ amount: 138, unit: 'lbs' }, barbell)).toEqual({ amount: 140, unit: 'lbs' })
  })

  test("converts to the equipment's unit first", () => {
    // 100 kg is 220.46 lbs
    expect(roundToEquipment({ amount: 100, unit: 'kg' }, barbell)).toEqual({ amount: 220, unit: 'lbs' })
  })

  test('stays within the lightest and the heaviest, also when the heaviest is not on a step', () => {
    expect(roundToEquipment({ amount: 10, unit: 'lbs' }, barbell)).toEqual({ amount: 45, unit: 'lbs' })
    expect(roundToEquipment({ amount: 60, unit: 'kg' }, dumbbells)).toEqual({ amount: 40, unit: 'kg' })
    expect(roundToEquipment({ amount: 60, unit: 'kg' }, { ...dumbbells, max: 41 })).toEqual({ amount: 40, unit: 'kg' })
  })

  test('handles fractional steps without floating-point noise', () => {
    expect(roundToEquipment({ amount: 18.6, unit: 'kg' }, dumbbells)).toEqual({ amount: 17.5, unit: 'kg' })
    expect(roundToEquipment({ amount: 0.7 * 3 * 10, unit: 'kg' }, dumbbells)).toEqual({ amount: 20, unit: 'kg' })
  })
})

test("canMake: only weights on the steps, in the equipment's unit, within its range", () => {
  expect(canMake({ amount: 135, unit: 'lbs' }, barbell)).toBe(true)
  expect(canMake({ amount: 137.5, unit: 'lbs' }, barbell)).toBe(false)
  expect(canMake({ amount: 60, unit: 'kg' }, barbell)).toBe(false)
  expect(canMake({ amount: 40, unit: 'lbs' }, barbell)).toBe(false)
  expect(canMake({ amount: 17.5, unit: 'kg' }, dumbbells)).toBe(true)
  expect(canMake({ amount: 42.5, unit: 'kg' }, dumbbells)).toBe(false)
})

describe('loadFor', () => {
  const [legCurl, press]: [ExerciseId, ExerciseId] = [crypto.randomUUID(), crypto.randomUUID()]
  const profile: Pick<GymProfile, 'equipment' | 'machines'> = {
    equipment: { barbell, bench: {}, machine: { unit: 'lbs', min: 10, step: 10 } },
    machines: { [legCurl]: { equipment: 'machine', name: 'leg curl', unit: 'lbs', min: 10, step: 20 } }
  }

  test("an exercise's own machine comes first", () => {
    expect(loadFor(profile, legCurl, ['machine'])).toEqual({ equipmentId: 'machine', load: { name: 'leg curl', unit: 'lbs', min: 10, step: 20 } })
  })

  test('otherwise the first equipment that takes a weight; none for bodyweight', () => {
    expect(loadFor(profile, press, ['bench', 'barbell'])).toEqual({ equipmentId: 'barbell', load: barbell })
    expect(loadFor(profile, press, ['bench'])).toBeNull()
    expect(loadFor({ equipment: {} }, press, ['barbell'])).toBeNull()
  })
})
