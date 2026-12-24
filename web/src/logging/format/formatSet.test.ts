import { describe, expect, test } from 'vitest'
import { formatPlannedExercise, formatSet } from './formatSet'
import type { PlannedExercise } from '../types'

describe('formatPlannedExercise', () => {
  const planned: PlannedExercise = { name: 'Bench Press', sets: 3, reps: 5, weight: '145', unit: 'lbs' }

  test('shows the weight in the preferred unit, with the planned weight in brackets', () => {
    expect(formatSet(planned, 'kg')).toBe('Bench Press: 3x5 at 65.8 kg (145 lbs)')
    expect(formatSet(planned, 'lbs')).toBe('Bench Press: 3x5 at 145 lbs')
  })

  test('leaves the weight out for bodyweight work', () => {
    expect(formatSet({ name: 'Pull-ups', sets: 2, reps: 8 }, 'kg')).toBe('Pull-ups: 2x8')
  })
})
