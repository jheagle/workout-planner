import { expect, test } from 'vitest'
import { measured } from './measured.ts'

test('gives the field in our unit, rounded, or nothing when it was not measured', () => {
  expect(measured('meters', 500049, 100)).toEqual({ meters: 5000 })
  expect(measured('calories', 397.6)).toEqual({ calories: 398 })
  for (const nothing of [0, null, undefined, NaN, -3]) expect(measured('meters', nothing)).toEqual({})
})
