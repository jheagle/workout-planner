import { expect, test } from 'vitest'
import type { ExerciseId } from '../records/types.ts'
import { againToDo, plannedToDo } from './exercisesToDo.ts'

const BENCH = '11111111-1111-4111-8111-111111111111'
const PLANK = '22222222-2222-4222-8222-222222222222'

test('a planned exercise has its weight, or is bodyweight', () => {
  const pullUps = { exercise_id: BENCH, name: 'Pull-ups', sets: 2, reps: 8 } as const
  expect(plannedToDo([pullUps, { ...pullUps, weight: '25', unit: 'lbs' }])).toEqual([
    { exercise_id: BENCH, name: 'Pull-ups', lines: [{ sets: 2, reps: 8, weight: null }] },
    { exercise_id: BENCH, name: 'Pull-ups', lines: [{ sets: 2, reps: 8, weight: { amount: 25, unit: 'lbs' } }] }
  ])
})

test('a past workout keeps its order and sets, without the reps in reserve or an exercise that is gone', () => {
  const weight = { amount: 50, unit: 'kg' } as const
  const names = new Map<ExerciseId, string>([[BENCH, 'Bench'], [PLANK, 'Plank']])
  expect(againToDo({
    date: '2026-12-14',
    exercises: [
      { exercise_id: PLANK, lines: [{ seconds: 45, weight: null }] },
      { exercise_id: '33333333-3333-4333-8333-333333333333', lines: [{ sets: 1, reps: 5, weight }] },
      { exercise_id: BENCH, lines: [{ sets: 1, reps: 8, rir: 2, weight }, { sets: 2, reps: 8, rir: 0, weight }, { sets: 1, reps: 6, weight }, { sets: 1, reps: 8, weight }] }
    ]
  }, names)).toEqual([
    { exercise_id: PLANK, name: 'Plank', lines: [{ sets: 1, seconds: 45, weight: null }] },
    { exercise_id: BENCH, name: 'Bench', lines: [{ sets: 3, reps: 8, weight }, { sets: 1, reps: 6, weight }, { sets: 1, reps: 8, weight }] }
  ])
})
