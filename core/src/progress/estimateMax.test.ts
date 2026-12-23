import { expect, test } from 'vitest'
import { estimateMax } from './estimateMax.ts'

test('Epley: weight x (1 + reps / 30); one rep is the weight', () => {
  expect(estimateMax(150, 10)).toBe(200)
  expect(estimateMax(200, 1)).toBe(200)
})
