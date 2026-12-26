import { describe, expect, test } from 'vitest'
import type { Workout } from '../records/types.ts'
import { liftProgress, MOST_REPS } from './liftProgress.ts'
import type { ProgressPoint } from './types.ts'

const id = '00000000-0000-4000-8000-000000000001'
const set = (row: Partial<Workout>): Workout => ({ _id: id, exercise_id: id, date: '2026-01-05', sets: 1, reps: 10, unit: 'kg', ...row })
const bodyWeights: ProgressPoint[] = [{ date: '2026-01-01', amount: 75 }, { date: '2026-02-01', amount: 72 }]

describe('liftProgress', () => {
  test('gives the best estimated max of each day, in date order', () => {
    const workouts = [
      set({ date: '2026-01-12', weight: '90' }),
      set({ weight: '60' }),
      set({ weight: '75' }),
      set({ weight: '45', reps: 12 })
    ]
    expect(liftProgress(workouts, { unit: 'kg' })).toEqual([{ date: '2026-01-05', amount: 100 }, { date: '2026-01-12', amount: 120 }])
  })

  test('gives one unit, whatever each set was logged in', () => {
    const [point] = liftProgress([set({ weight: '100', unit: 'lbs', reps: 1 })], { unit: 'kg' })
    expect(point?.amount).toBeCloseTo(45.359237, 6)
  })

  test('leaves out sets that say nothing about a max', () => {
    const undated: Workout = { _id: id, exercise_id: id, reps: 10, weight: '60', unit: 'kg' }
    const hold: Workout = { _id: id, exercise_id: id, date: '2026-01-05', seconds: 60, weight: '60', unit: 'kg' }
    const workouts = [undated, hold, set({}), set({ weight: '0' }), set({ weight: '60', reps: 0 }), set({ weight: '100', reps: 245 })]
    expect(liftProgress(workouts, { unit: 'kg' })).toEqual([])
    expect(liftProgress([set({ weight: '60', reps: MOST_REPS })], { unit: 'kg' })).toHaveLength(1)
  })

  test('counts the body on that day for a body weight lift, with or without added weight', () => {
    const workouts = [set({}), set({ date: '2026-02-03', weight: '18', reps: 10 }), set({ date: '2025-12-31' })]
    // The last one is from before the first weigh-in
    expect(liftProgress(workouts, { unit: 'kg', kind: 'body', bodyWeights })).toEqual([{ date: '2026-01-05', amount: 100 }, { date: '2026-02-03', amount: 120 }])
  })

  test('takes the counterweight off for an assisted lift, so less help is a higher max', () => {
    const workouts = [set({ weight: '30' }), set({ date: '2026-01-12', weight: '15' }), set({ date: '2026-01-13', weight: '75' })]
    expect(liftProgress(workouts, { unit: 'kg', kind: 'assisted', bodyWeights })).toEqual([{ date: '2026-01-05', amount: 60 }, { date: '2026-01-12', amount: 80 }])
  })
})

test('a set with reps left counts for more than the same set to failure', () => {
  const set = (rir?: number): Workout => ({ _id: crypto.randomUUID(), exercise_id: crypto.randomUUID(), date: '2026-12-26', reps: 8, weight: '150', unit: 'lbs', ...(rir === undefined ? {} : { rir }) })
  expect(liftProgress([set(0), set(2)], { unit: 'lbs' })).toEqual([{ date: '2026-12-26', amount: 200 }])
  expect(liftProgress([set()], { unit: 'lbs' })).toEqual(liftProgress([set(0)], { unit: 'lbs' }))
})
