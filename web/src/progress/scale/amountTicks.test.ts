import { expect, test } from 'vitest'
import { amountTicks } from './amountTicks'

test('gives round numbers that cover the amounts', () => {
  expect(amountTicks(67.3, 77.1)).toEqual([65, 70, 75, 80])
  expect(amountTicks(6, 24.2)).toEqual([5, 10, 15, 20, 25])
  expect(amountTicks(0.1, 0.4)).toEqual([0.1, 0.2, 0.3, 0.4])
})

test('still gives an axis when every amount is the same', () => {
  const ticks = amountTicks(70, 70)
  expect(ticks.length).toBeGreaterThan(1)
  expect(ticks[0]).toBeLessThanOrEqual(70)
  expect(ticks.at(-1)).toBeGreaterThanOrEqual(70)
})
