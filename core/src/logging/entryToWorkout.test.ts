import { expect, test } from 'vitest'
import { entryToWorkout } from './entryToWorkout.ts'
import type { SavedEntry } from './types.ts'
import { workoutToEntry } from './workoutToEntry.ts'

const id = '11111111-1111-4111-8111-111111111111'
const entry: SavedEntry = { _id: id, exercise_id: id, date: '2026-12-24', type: 'strength', sets: 3, reps: 10, rir: 0, weight: { amount: 62.5, unit: 'kg' }, order: 4, saved_at: '2026-12-24T15:00:00.000Z' }

test('an entry becomes the same record the computer import makes, and back', () => {
  expect(entryToWorkout(entry)).toEqual({ _id: id, exercise_id: id, date: '2026-12-24', type: 'strength', sets: 3, reps: 10, rir: 0, weight: '62.5', unit: 'kg', order: 4, saved_at: entry.saved_at })
  const hold: SavedEntry = { _id: id, exercise_id: id, date: '2026-12-24', type: 'strength', sets: 1, seconds: 45, weight: null, order: 5, saved_at: entry.saved_at }
  expect(entryToWorkout(hold)).not.toHaveProperty('weight')
  for (const one of [entry, hold]) expect(workoutToEntry(entryToWorkout(one))).toEqual(one)
})

test("a record that wasn't logged on a phone isn't an entry", () => {
  expect(workoutToEntry({ _id: id, exercise_id: id, date: '2024-06-05', reps: 5 })).toBeNull()
})
