import { expect, test } from 'vitest'
import { estimateMax } from './estimateMax.ts'

test('Epley: weight x (1 + reps / 30); one rep is the weight', () => {
  expect(estimateMax(150, 10)).toBe(200)
  expect(estimateMax(200, 1)).toBe(200)
})

test('reps left in reserve count too: 8 with 2 left is as strong as 10 to failure', () => {
  expect(estimateMax(150, 8, 2)).toBe(200)
  expect(estimateMax(150, 1, 0)).toBe(150)
  expect(estimateMax(150, 1, 2)).toBe(estimateMax(150, 3))
})
