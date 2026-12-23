import { expect, test } from 'vitest'
import type { BodyWeight, Exercise, Workout } from '../records/types.ts'
import { progressData } from './progressData.ts'

const id = (last: number): Exercise['_id'] => `00000000-0000-4000-8000-00000000000${String(last)}` as Exercise['_id']
const days = ['2026-01-05', '2026-01-12', '2026-01-19'] as const
const onEachDay = (exercise: Exercise, weight?: `${number}`): Workout[] =>
  days.map(date => ({ _id: id(9), exercise_id: exercise._id, date, reps: 10, unit: 'kg', ...(weight ? { weight } : {}) }))

test('gives the weigh-ins and each lift by name, rounded, without lifts that were hardly done', () => {
  const squat: Exercise = { _id: id(1), name: 'Squat' }
  const pullUps: Exercise = { _id: id(2), name: 'Pull-ups' }
  const once: Exercise = { _id: id(3), name: 'Bench press' }
  const never: Exercise = { _id: id(4), name: 'Dips' }
  const bodyWeights: BodyWeight[] = [{ _id: id(5), date: '2026-01-01', weight: '74.123', unit: 'kg' }]
  const data = progressData({
    exercises: [squat, pullUps, once, never],
    workouts: [...onEachDay(squat, '100'), ...onEachDay(pullUps), ...onEachDay(once, '50').slice(0, 2)],
    bodyWeights,
    activities: [{ date: '2026-01-06', type: 'run', seconds: 1800 }],
    muscles: [{ _id: id(6), key: 'quads', name: 'Quadriceps' }],
    exerciseMuscle: [{ _id: id(7), exercise_id: squat._id, muscle_id: id(6), muscle_rank: 100 }],
    loadKinds: new Map([[pullUps._id, 'body']]),
    machineChanges: new Map([[squat._id, ['2026-01-12']]])
  })
  expect(data).toEqual({
    unit: 'kg',
    bodyWeight: [{ date: '2026-01-01', amount: 74.12 }],
    lifts: [
      { _id: pullUps._id, name: 'Pull-ups', points: days.map(date => ({ date, amount: 98.83 })) },
      { _id: squat._id, name: 'Squat', points: days.map(date => ({ date, amount: 133.33 })), newMachine: ['2026-01-12'] }
    ],
    activeDays: { lifting: [...days], other: ['2026-01-06'] },
    muscles: [{ name: 'Quadriceps', weeks: days.map(week => ({ week, sets: 1 })) }]
  })
})
