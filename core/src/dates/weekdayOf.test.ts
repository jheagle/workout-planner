import { expect, test } from 'vitest'
import { weekdayOf } from './weekdayOf.ts'

test('1 is Monday, 7 is Sunday', () => {
  expect(weekdayOf('2026-11-30')).toBe(1)
  expect(weekdayOf('2026-12-03')).toBe(4)
  expect(weekdayOf('2026-12-06')).toBe(7)
})
