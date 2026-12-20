import { expect, test } from 'vitest'
import { isRecord } from './isRecord'

test('accepts objects only', () => {
  expect(isRecord({ name: 'Squat' })).toBe(true)
  for (const value of [null, undefined, 'Squat', 3]) expect(isRecord(value)).toBe(false)
})
