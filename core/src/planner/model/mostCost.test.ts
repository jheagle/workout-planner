import { expect, test } from 'vitest'
import { mostCost } from './mostCost.ts'
import { usageCost } from './usageCost.ts'

test.each(['claude-haiku-5-5', 'claude-opus-5-5'])('%s: a full reply to a prompt of one token a byte costs no more', model => {
  for (const bytes of [1, 40_000, 100_000, 100_001, 250_000]) {
    expect(usageCost({ cache_creation_input_tokens: bytes, output_tokens: 64_000 }, model)).toBeCloseTo(mostCost(model, bytes, 64_000))
  }
})

test("a model without a price can't be asked", () => {
  expect(() => mostCost('new', 1, 1)).toThrow('new has no price')
})
