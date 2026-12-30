import { expect, test } from 'vitest'
import type { BodyWeight } from '../records/types.ts'
import { bodyweightOn } from './bodyweightOn.ts'

const rows: BodyWeight[] = [
  { _id: crypto.randomUUID(), date: '2026-12-01', weight: '170', unit: 'lbs' },
  { _id: crypto.randomUUID(), date: '2026-11-20', weight: '74', unit: 'kg' },
  { _id: crypto.randomUUID(), date: '2026-11-23', weight: '74.3', unit: 'kg' }
]

test("the last weigh-in on or before the day, in the profile's unit, with its date", () => {
  expect(bodyweightOn(rows, { unit: 'lbs' }, '2026-11-30')).toEqual({ amount: 163.8, unit: 'lbs', date: '2026-11-23' })
  expect(bodyweightOn(rows, { unit: 'lbs' }, '2026-12-01')).toEqual({ amount: 170, unit: 'lbs', date: '2026-12-01' })
})

test("without one, the profile's bodyweight (no date), or null", () => {
  expect(bodyweightOn(rows, { unit: 'lbs' }, '2026-11-01')).toBeNull()
  expect(bodyweightOn([], { unit: 'lbs', bodyweight: { amount: 165, unit: 'lbs' } }, '2026-12-01')).toEqual({ amount: 165, unit: 'lbs', date: null })
})
