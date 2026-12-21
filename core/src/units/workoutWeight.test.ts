import { describe, expect, test } from 'vitest'
<<<<<<< HEAD
import { workoutWeight } from './workoutWeight'
=======
import { workoutWeight } from './workoutWeight.ts'
>>>>>>> main

describe('workoutWeight', () => {
  test('a workout\'s weight comes from weight and unit, or from the old weight_effort text', () => {
    expect(workoutWeight({ weight: '67.5', unit: 'lbs' })).toEqual({ amount: 67.5, unit: 'lbs' })
    expect(workoutWeight({ weight: '20', unit: 'kg' })).toEqual({ amount: 20, unit: 'kg' })
    expect(workoutWeight({ weight_effort: '180lbs' })).toEqual({ amount: 180, unit: 'lbs' })
    // @ts-expect-error Intentionally sending invalid parameter that could be real data
    expect(workoutWeight({ seconds: 30 })).toBeNull()
  })
<<<<<<< HEAD
=======

  test('an empty weight is no weight, not 0', () => {
    // @ts-expect-error An empty string isn't a number, but a cleared input can save one
    expect(workoutWeight({ weight: '', unit: 'lbs' })).toBeNull()
    expect(workoutWeight({ weight: '0', unit: 'lbs' })).toEqual({ amount: 0, unit: 'lbs' })
  })
>>>>>>> main
})
