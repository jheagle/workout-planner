import { expect, test } from 'vitest'
import type { ExerciseMuscle, Muscle, UUID, Workout } from '../records/types.ts'
import { muscleWeeks } from './muscleWeeks.ts'

const id = (last: number): UUID => `00000000-0000-4000-8000-00000000000${String(last)}` as UUID
const [chest, delts, calves, bench, press] = [id(1), id(2), id(3), id(4), id(5)]
const muscles: Muscle[] = [{ _id: chest, key: 'chest', name: 'Chest' }, { _id: delts, key: 'delts', name: 'Deltoids' }, { _id: calves, key: 'calves', name: 'Calves' }]
const links: ExerciseMuscle[] = [
  { _id: id(6), exercise_id: bench, muscle_id: chest, muscle_rank: 100 },
  { _id: id(7), exercise_id: bench, muscle_id: delts, muscle_rank: 50 },
  { _id: id(8), exercise_id: press, muscle_id: delts, muscle_rank: 100 }
]
const row = (exercise_id: UUID, rest: Partial<Workout>): Workout => ({ _id: id(9), exercise_id, ...rest })

test("adds up each muscle's share of the sets, by week from Monday", () => {
  const workouts = [
    row(bench, { date: '2026-01-12', sets: 2 }),
    row(bench, { date: '2026-01-05', sets: 3 }),
    row(press, { date: '2026-01-11' }), // no sets: one
    row(bench, { sets: 5 })
  ]
  expect(muscleWeeks(muscles, links, workouts, 26)).toEqual([
    { name: 'Chest', weeks: [{ week: '2026-01-05', sets: 3 }, { week: '2026-01-12', sets: 2 }] },
    { name: 'Deltoids', weeks: [{ week: '2026-01-05', sets: 2.5 }, { week: '2026-01-12', sets: 1 }] },
    { name: 'Calves', weeks: [] }
  ])
})

test('gives only the last weeks, counted back from the last workout', () => {
  const workouts = ['2026-01-05', '2026-01-12', '2026-01-25'].map(date => row(bench, { date: date as '2026-01-05', sets: 1 }))
  expect(muscleWeeks(muscles, links, workouts, 2)[0]?.weeks).toEqual([{ week: '2026-01-12', sets: 1 }, { week: '2026-01-19', sets: 1 }])
  expect(muscleWeeks(muscles, links, [], 2)[0]?.weeks).toEqual([])
})
