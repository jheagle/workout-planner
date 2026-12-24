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
  const hamstrings = crypto.randomUUID()
  const links = [{ _id: crypto.randomUUID(), exercise_id: deadlift, muscle_id: hamstrings, muscle_rank: 100 }]
  expect(loggingExercises(exercises, workouts, links)).toEqual([
    { _id: deadlift, name: 'Deadlift', muscles: [{ _id: hamstrings, rank: 100 }] },
    { _id: squat, name: 'Squat', lastSession: { date: '2026-12-14', lines: [{ sets: 3, reps: 5, weight: null }] } }
  ])
})
