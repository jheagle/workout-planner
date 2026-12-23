import { expect, test } from 'vitest'
import { formatMonth } from './formatMonth'

test('gives the month and the year, short', () => {
  expect(formatMonth('2025-07-01')).toBe('Jul 25')
  expect(formatMonth('2026-12-31')).toBe('Dec 26')
})
