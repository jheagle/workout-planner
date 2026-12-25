import { describe, expect, test } from 'vitest'
import { formatPlannedAmount } from './formatPlannedAmount'
import type { PlannedExercise } from '../types'

describe('formatPlannedAmount', () => {
  const planned: Omit<PlannedExercise, 'exercise_id' | 'name'> = { sets: 3, reps: 5, weight: '145', unit: 'lbs' }

  test('shows the weight in the preferred unit, with the planned weight in brackets', () => {
    expect(formatPlannedAmount(planned, 'kg')).toBe('3x5 at 65.8 kg (145 lbs)')
    expect(formatPlannedAmount(planned, 'lbs')).toBe('3x5 at 145 lbs')
  })

  test('leaves the weight out for bodyweight work', () => {
    expect(formatPlannedAmount({ sets: 2, reps: 8 }, 'kg')).toBe('2x8')
  })
})
