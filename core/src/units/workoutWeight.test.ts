import { describe, expect, test } from 'vitest'
import { workoutWeight } from './workoutWeight'

describe('workoutWeight', () => {
  test('a workout\'s weight comes from weight and unit, or from the old weight_effort text', () => {
    expect(workoutWeight({ weight: '67.5', unit: 'lbs' })).toEqual({ amount: 67.5, unit: 'lbs' })
    expect(workoutWeight({ weight: '20', unit: 'kg' })).toEqual({ amount: 20, unit: 'kg' })
    expect(workoutWeight({ weight_effort: '180lbs' })).toEqual({ amount: 180, unit: 'lbs' })
    // @ts-expect-error Intentionally sending invalid parameter that could be real data
    expect(workoutWeight({ seconds: 30 })).toBeNull()
  })
})
