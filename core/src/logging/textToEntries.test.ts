import { describe, expect, test } from 'vitest'
import { entriesToText } from './entriesToText.ts'
import { textToEntries } from './textToEntries.ts'
import type { SavedEntry } from './types.ts'

const entry = (order: number, values: Partial<SavedEntry> = {}): SavedEntry => ({
  _id: crypto.randomUUID(),
  exercise_id: crypto.randomUUID(),
  date: '2026-12-19',
  type: 'strength',
  order,
  saved_at: `2026-12-19T15:0${String(order)}:00.000Z`,
  sets: 3,
  reps: 10,
  weight: { amount: 52.5, unit: 'lbs' },
  ...values
})

describe('entriesToText and textToEntries', () => {
  test('a copied workout reads back unchanged', () => {
    const { reps, ...hold } = entry(3, { seconds: 30, weight: null })
    expect(reps).toBe(10)
    const entries = [entry(1), entry(2, { rir: 2, weight: { amount: 20, unit: 'kg' } }), hold]
    expect(textToEntries(entriesToText(entries))).toEqual({ entries, exercises: [] })
    expect(textToEntries(`\n ${entriesToText(entries)} \n`)).toEqual({ entries, exercises: [] })
  })

  test('one entry per line', () => {
    expect(entriesToText([entry(1), entry(2)]).split('\n')).toHaveLength(4)
  })

  test('no entries is fine', () => {
    expect(textToEntries(entriesToText([]))).toEqual({ entries: [], exercises: [] })
  })

  test("the user's own exercises go with the entries that use them", () => {
    const own = { _id: crypto.randomUUID(), name: 'Zercher squat', muscles: [{ _id: crypto.randomUUID(), rank: 100 }] }
    const entries = [entry(1, { exercise_id: own._id }), entry(2)]
    const text = entriesToText(entries, [{ ...own, custom: true }, { _id: crypto.randomUUID(), name: 'Not logged' }])
    expect(textToEntries(text)).toEqual({ entries, exercises: [own] })
  })
})

describe('textToEntries', () => {
  test('a text that was cut off gives an error, not part of the workout', () => {
    expect(() => textToEntries(entriesToText([entry(1), entry(2)]).slice(0, -40))).toThrow('copy it again')
  })

  test('refuses other text, and a version it does not know', () => {
    expect(() => textToEntries('[]')).toThrow("isn't from the workout planner")
    expect(() => textToEntries('{"workoutPlanner":2,"entries":[]}')).toThrow("Can't read version 2")
  })

  test('refuses an exercise with a muscle that can\'t be right', () => {
    const own = { _id: crypto.randomUUID(), name: 'Cable row', muscles: [{ _id: crypto.randomUUID(), rank: 101 }] }
    expect(() => textToEntries(JSON.stringify({ workoutPlanner: 1, exercises: [own], entries: [] }))).toThrow("exercises in this text can't be read")
  })

  test('refuses an exercise with no name', () => {
    const text = JSON.stringify({ workoutPlanner: 1, exercises: [{ _id: crypto.randomUUID(), name: ' ' }], entries: [] })
    expect(() => textToEntries(text)).toThrow("exercises in this text can't be read")
  })

  test.each([
    { date: '19/12/2026' }, { type: undefined }, { type: 'knitting' }, { saved_at: 'yesterday' }, { saved_at: undefined }, { reps: '10' }, { sets: -1 }, { rir: -1 }, { rir: '2' }, { weight: undefined }, { weight: { amount: 50, unit: 'stone' } }
  ])('refuses an entry with %o', values => {
    const text = JSON.stringify({ workoutPlanner: 1, entries: [entry(1), { ...entry(2), ...values }] })
    expect(() => textToEntries(text)).toThrow("Entry 2 can't be read")
  })
})

test('what an entry was done in place of is kept', () => {
  const swapped = entry(1, { instead_of: crypto.randomUUID() })
  expect(textToEntries(entriesToText([swapped])).entries).toEqual([swapped])
  const damaged = JSON.stringify({ workoutPlanner: 1, entries: [{ ...swapped, instead_of: 5 }] })
  expect(() => textToEntries(damaged)).toThrow("Entry 1 can't be read")
})
