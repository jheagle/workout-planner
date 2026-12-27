import { describe, expect, test } from 'vitest'
import { countSets } from '../logging/countSets.ts'
import { isSameSet } from '../logging/isSameSet.ts'
import type { LoggedLine } from '../logging/types.ts'
import type { PlannedExercise } from '../records/types.ts'
import { nextSet } from './nextSet.ts'

const planned: PlannedExercise = { exercise_id: 'bench' as PlannedExercise['exercise_id'], name: 'Bench', sets: 3, reps: 8, weight: '145', unit: 'lbs' }
const line: LoggedLine = { sets: 2, reps: 8, weight: { amount: 145, unit: 'lbs' } }

describe('nextSet', () => {
  test('the first is as planned, one set of it', () => {
    expect(nextSet(planned, [])).toEqual({ sets: 1, reps: 8, weight: { amount: 145, unit: 'lbs' } })
  })

  test('the others are like the one before, without its reps in reserve', () => {
    const lighter: LoggedLine = { sets: 1, reps: 7, rir: 0, weight: { amount: 135, unit: 'lbs' } }
    expect(nextSet(planned, [line, lighter])).toEqual({ sets: 1, reps: 7, weight: { amount: 135, unit: 'lbs' } })
  })

  test('a hold in its place stays a hold', () => {
    expect(nextSet(planned, [{ sets: 1, seconds: 45, weight: null }])).toEqual({ sets: 1, seconds: 45, weight: null })
  })
})

describe('isSameSet', () => {
  test('only the number of sets may differ', () => {
    expect(isSameSet(line, { ...line, sets: 1 })).toBe(true)
  })

  test.each<Partial<LoggedLine>>([{ reps: 7 }, { seconds: 8 }, { rir: 0 }, { weight: null }, { weight: { amount: 145, unit: 'kg' } }, { weight: { amount: 150, unit: 'lbs' } }])('%j is another set', change => {
    expect(isSameSet(line, { ...line, ...change })).toBe(false)
  })
})

test('countSets adds up the sets, one for a line that does not say', () => {
  expect(countSets([line, { reps: 5, weight: null }])).toBe(3)
  expect(countSets([])).toBe(0)
})
