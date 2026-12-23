import { expect, test } from 'vitest'
import { mondayOf } from './mondayOf.ts'

test('gives the Monday on or before the date', () => {
  expect(mondayOf('2026-12-21')).toBe('2026-12-21')
  expect(mondayOf('2026-12-27')).toBe('2026-12-21')
  expect(mondayOf('2026-01-01')).toBe('2025-12-29')
})
