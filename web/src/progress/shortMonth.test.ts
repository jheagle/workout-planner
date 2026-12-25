import { expect, test } from 'vitest'
import { shortMonth } from './shortMonth'

test('names the month of the first and the last day', () => {
  expect(shortMonth('2026-12-01')).toBe('Dec')
  expect(shortMonth('2026-09-30')).toBe('Sep')
})
