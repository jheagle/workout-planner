import { describe, expect, test } from 'vitest'
import type { Workout } from '../records/types.ts'
import { lastSessions } from './lastSessions.ts'

const press = crypto.randomUUID()
const pullUps = crypto.randomUUID()
const workout = (values: Partial<Workout>): Workout => ({ _id: crypto.randomUUID(), exercise_id: press, date: '2026-12-14', sets: 1, order: 0, ...values })

describe('lastSessions', () => {
  test('keeps every line from the last day, in the order they were logged', () => {
    const sessions = lastSessions([
      workout({ reps: 4, rir: 0, weight: '81', unit: 'lbs', order: 2 }),
      workout({ reps: 8, weight: '81', unit: 'lbs', date: '2026-10-30' }),
      workout({ reps: 12, weight: '55', unit: 'lbs', order: 0 }),
      workout({ reps: 6, weight: '81', unit: 'lbs', order: 1 })
    ])
    expect(sessions.get(press)).toEqual({
      date: '2026-12-14',
      lines: [
        { sets: 1, reps: 12, weight: { amount: 55, unit: 'lbs' } },
        { sets: 1, reps: 6, weight: { amount: 81, unit: 'lbs' } },
        { sets: 1, reps: 4, rir: 0, weight: { amount: 81, unit: 'lbs' } }
      ]
    })
  })

  test('each exercise has its own last day', () => {
    const sessions = lastSessions([workout({ reps: 12 }), workout({ exercise_id: pullUps, reps: 10, date: '2026-11-23' })])
    expect(sessions.get(press)?.date).toBe('2026-12-14')
    expect(sessions.get(pullUps)?.date).toBe('2026-11-23')
  })

  test('bodyweight has no weight, and a hold has its seconds', () => {
    const sessions = lastSessions([workout({ reps: 8 }), workout({ exercise_id: pullUps, sets: 2, seconds: 30 })])
    expect(sessions.get(press)?.lines).toEqual([{ sets: 1, reps: 8, weight: null }])
    expect(sessions.get(pullUps)?.lines).toEqual([{ sets: 2, seconds: 30, weight: null }])
  })

  test('a workout with no date is left out', () => {
    expect(lastSessions([{ _id: crypto.randomUUID(), exercise_id: press, reps: 5 }]).size).toBe(0)
  })
})
