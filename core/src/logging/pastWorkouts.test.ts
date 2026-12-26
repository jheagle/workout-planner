import { expect, test } from 'vitest'
import type { Workout } from '../records/types.ts'
import { pastWorkouts } from './pastWorkouts.ts'

const press = crypto.randomUUID()
const plank = crypto.randomUUID()
const workout = (values: Partial<Workout>): Workout => ({ _id: crypto.randomUUID(), exercise_id: press, date: '2026-12-14', sets: 1, reps: 5, order: 0, ...values })

test('gives each day before today, newest first, with its exercises and their lines in the order they were done', () => {
  const undated: Workout = { _id: crypto.randomUUID(), exercise_id: press, reps: 5 }
  expect(pastWorkouts([
    workout({ order: 3, reps: 4, rir: 0 }),
    workout({ order: 2, exercise_id: plank, seconds: 45 }),
    workout({ order: 1, weight: '80', unit: 'kg' }),
    workout({ date: '2026-12-20' }),
    workout({ date: '2026-12-26' }),
    undated
  ], '2026-12-26')).toEqual([
    { date: '2026-12-20', exercises: [{ exercise_id: press, lines: [{ sets: 1, reps: 5, weight: null }] }] },
    {
      date: '2026-12-14',
      exercises: [
        { exercise_id: press, lines: [{ sets: 1, reps: 5, weight: { amount: 80, unit: 'kg' } }, { sets: 1, reps: 4, rir: 0, weight: null }] },
        { exercise_id: plank, lines: [{ sets: 1, reps: 5, seconds: 45, weight: null }] }
      ]
    }
  ])
})
