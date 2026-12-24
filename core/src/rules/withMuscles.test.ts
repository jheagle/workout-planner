import { expect, test } from 'vitest'
import type { ExerciseMuscle, UUID, Workout } from '../records/types.ts'
import { withMuscles } from './withMuscles.ts'

const [bench, unknown, chest, triceps] = Array.from({ length: 4 }, () => crypto.randomUUID()) as [UUID, UUID, UUID, UUID]
const link = (muscle_id: UUID, muscle_rank: number): ExerciseMuscle => ({ _id: crypto.randomUUID(), exercise_id: bench, muscle_id, muscle_rank })
const workout = (exercise_id: UUID): Workout => ({ _id: crypto.randomUUID(), exercise_id, date: '2026-12-24', sets: 3 })

test("gives each workout its exercise's muscles, and none to one it doesn't know", () => {
  const workouts = [workout(bench), workout(unknown)]
  expect(withMuscles(workouts, [link(chest, 100), link(triceps, 50)])).toEqual([
    { ...workouts[0], muscles: [{ _id: chest, rank: 100 }, { _id: triceps, rank: 50 }] },
    { ...workouts[1], muscles: [] }
  ])
})
