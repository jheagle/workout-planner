import { expect, test } from 'vitest'
import { daysBetween } from './daysBetween.ts'

test('counts the days, over a clock change and a leap day, and back', () => {
  expect(daysBetween('2026-03-01', '2026-03-31')).toBe(30)
  expect(daysBetween('2024-02-28', '2024-03-01')).toBe(2)
  expect(daysBetween('2026-01-02', '2025-12-31')).toBe(-2)
  expect(daysBetween('2026-01-02', '2026-01-02')).toBe(0)
})
