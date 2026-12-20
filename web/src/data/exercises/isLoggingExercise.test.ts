import { expect, test } from 'vitest'
import { isLoggingExercise } from './isLoggingExercise'

const exercise = { _id: '11111111-1111-4111-8111-111111111111', name: 'Pull-up' }
const withLine = (line: unknown) => ({ ...exercise, lastSession: { date: '2026-12-14', lines: [line] } })

test('accepts an exercise never done, weights, bodyweight and holds', () => {
  expect(isLoggingExercise(exercise)).toBe(true)
  expect(isLoggingExercise(withLine({ sets: 3, reps: 10, weight: { amount: 50, unit: 'lbs' } }))).toBe(true)
  expect(isLoggingExercise(withLine({ sets: 3, reps: 8, weight: null }))).toBe(true)
  expect(isLoggingExercise(withLine({ seconds: 45, weight: null }))).toBe(true)
})

test('rejects a missing field, or a malformed session', () => {
  expect(isLoggingExercise(null)).toBe(false)
  expect(isLoggingExercise({ _id: exercise._id })).toBe(false)
  expect(isLoggingExercise({ ...exercise, lastSession: { date: '2026-12-14' } })).toBe(false)
  expect(isLoggingExercise(withLine({ sets: 3, reps: 10 }))).toBe(false)
  expect(isLoggingExercise(withLine({ sets: '3', reps: 10, weight: null }))).toBe(false)
  expect(isLoggingExercise(withLine({ sets: 3, reps: 10, weight: { amount: 50, unit: 'stone' } }))).toBe(false)
})
