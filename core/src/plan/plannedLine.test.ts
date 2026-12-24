import { expect, test } from 'vitest'
import { plannedLine } from './plannedLine.ts'

test('a planned exercise is logged with its weight, or as bodyweight', () => {
  const pullUps = { exercise_id: crypto.randomUUID(), name: 'Pull-ups', sets: 2, reps: 8 }
  expect(plannedLine(pullUps)).toEqual({ sets: 2, reps: 8, weight: null })
  expect(plannedLine({ ...pullUps, weight: '25', unit: 'lbs' })).toEqual({ sets: 2, reps: 8, weight: { amount: 25, unit: 'lbs' } })
})
