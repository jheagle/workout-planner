import { expect, test } from 'vitest'
import { addDays } from './addDays.ts'

test('goes forward and back, over a clock change, a leap day and a new year', () => {
  expect(addDays('2026-03-07', 2)).toBe('2026-03-09')
  expect(addDays('2024-02-28', 2)).toBe('2024-03-01')
  expect(addDays('2026-01-02', -3)).toBe('2025-12-30')
})
