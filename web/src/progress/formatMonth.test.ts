import { expect, test } from 'vitest'
import { formatMonth } from './formatMonth'

test('gives the month, short, and the year', () => {
  expect(formatMonth('2025-07-01')).toBe('Jul 2025')
  expect(formatMonth('2026-12-31')).toBe('Dec 2026')
})
