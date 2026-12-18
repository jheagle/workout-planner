import { expect, test } from 'vitest'
import { loggingExercises } from './loggingExercises.ts'

test('every exercise by name, with its last session when it has one', () => {
  const squat = crypto.randomUUID()
  const deadlift = crypto.randomUUID()
  const exercises = [
    { _id: squat, name: 'Squat', description: 'left out' },
    { _id: deadlift, name: 'Deadlift' }
  ]
  const workouts = [{ _id: crypto.randomUUID(), exercise_id: squat, date: '2026-12-14' as const, sets: 3, reps: 5, note: 'left out' }]
  expect(loggingExercises(exercises, workouts)).toEqual([
    { _id: deadlift, name: 'Deadlift' },
    { _id: squat, name: 'Squat', lastSession: { date: '2026-12-14', lines: [{ sets: 3, reps: 5, weight: null }] } }
  ])
})
