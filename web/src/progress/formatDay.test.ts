import { expect, test } from 'vitest'
import { formatDay } from './formatDay'

test('gives the month and the day', () => {
  expect(formatDay('2026-12-07')).toBe('Dec 7')
  expect(formatDay('2026-07-21')).toBe('Jul 21')
})
