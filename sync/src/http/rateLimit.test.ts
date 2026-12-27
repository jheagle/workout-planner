import { expect, test } from 'vitest'
import { rateLimit } from './rateLimit.ts'

test('it refuses one too many of the same, until the time is up', () => {
  let now = 1_000_000
  const count = rateLimit(2, 15, () => now)
  count('a')
  count('a')
  expect(() => { count('a') }).toThrow('Too many tries')
  count('b')
  now += 15 * 60_000 - 1
  expect(() => { count('a') }).toThrow('Too many tries')
  now += 1
  count('a')
})
