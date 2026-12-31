import { expect, test } from 'vitest'
import { usageCost } from './usageCost.ts'

test('prices each kind of token, and knows no price for an unknown model', () => {
  expect(usageCost({ input_tokens: 1e6, output_tokens: 1e6, cache_creation_input_tokens: 1e6, cache_read_input_tokens: 1e6 }, 'claude-opus-5-5')).toBeCloseTo(29.2)
  expect(usageCost({ output_tokens: 1e6 }, 'claude-sonnet-5-5')).toBe(10)
  expect(usageCost({ output_tokens: 1 }, 'fake')).toBeNull()
  expect(usageCost(null, 'claude-opus-5-5')).toBe(0)
})

test('a batch costs half', () => {
  expect(usageCost({ output_tokens: 1e6 }, 'claude-opus-5-5', true)).toBe(10)
})

test('Haiku costs five times as much once the prompt is over 100,000 tokens, those from the cache included', () => {
  const usage = { input_tokens: 10_000, cache_read_input_tokens: 90_000, output_tokens: 10_000 }
  expect(usageCost(usage, 'claude-haiku-5-5')).toBeCloseTo(0.0069)
  expect(usageCost({ ...usage, input_tokens: 10_001 }, 'claude-haiku-5-5')).toBeCloseTo(0.0345)
  expect(usageCost({ input_tokens: 500_000 }, 'claude-opus-5-5')).toBe(2)
})

test('when a model declined and another took over, both are paid for', () => {
  const declined = { type: 'message', model: 'claude-opus-5-5', input_tokens: 10_000, output_tokens: 5_000 }
  const answered = { type: 'fallback_message', model: 'claude-opus-4-8', input_tokens: 10_000, output_tokens: 20_000 }
  const usage = { input_tokens: 10_000, output_tokens: 20_000, iterations: [declined, answered] }
  expect(usageCost(usage, 'claude-opus-4-8')).toBeCloseTo(0.14 + 0.55)
  expect(usageCost({ ...usage, iterations: [{ ...declined, model: 'new' }, answered] }, 'claude-opus-4-8')).toBeNull()
})
