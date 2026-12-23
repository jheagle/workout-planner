import { expect, test } from 'vitest'
import type { NewActivity } from '../activities/types.ts'
import type { Workout } from '../records/types.ts'
import { activeDays } from './activeDays.ts'

const id = '00000000-0000-4000-8000-000000000001'

test('gives each day once, in order, without undated workouts and short activities', () => {
  const workouts: Workout[] = [
    { _id: id, exercise_id: id, date: '2026-01-07' },
    { _id: id, exercise_id: id, date: '2026-01-05' },
    { _id: id, exercise_id: id, date: '2026-01-05' },
    { _id: id, exercise_id: id }
  ]
  const activities: NewActivity[] = [
    { date: '2026-01-06', type: 'run', seconds: 1800 },
    { date: '2026-01-05', type: 'swim', seconds: 500, total_seconds: 1500 },
    { date: '2026-01-08', type: 'walk', seconds: 599 }
  ]
  expect(activeDays(workouts, activities)).toEqual({ lifting: ['2026-01-05', '2026-01-07'], other: ['2026-01-05', '2026-01-06'] })
})
