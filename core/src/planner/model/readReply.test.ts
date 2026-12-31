import { expect, test } from 'vitest'
import { PlanModelError } from './PlanModelError.ts'
import { readReply } from './readReply.ts'
import type { ModelResponse } from './types.ts'

const spent = { usage: { input_tokens: 100, output_tokens: 50 }, model: 'claude-opus-5-5' }
const response = (values: Partial<ModelResponse> = {}): ModelResponse => ({
  ...spent,
  stop_reason: 'end_turn',
  content: [{ type: 'thinking' }, { type: 'text', text: '{"summary":"s",' }, { type: 'text', text: '"weeks":[]}' }],
  ...values
})

const errorOf = (values: Partial<ModelResponse>): unknown => {
  try {
    return readReply(response(values), 10)
  } catch (error) {
    return error
  }
}

test('the plan is read from its text, and the content stays as it came', () => {
  expect(readReply(response(), 10)).toEqual({ ...spent, plan: { summary: 's', weeks: [] }, content: response().content })
})

test("a reply that isn't JSON gives no plan", () => {
  expect(readReply(response({ content: [{ type: 'text', text: 'not json' }] }), 10).plan).toBeNull()
  expect(readReply(response({ content: [] }), 10).plan).toBeNull()
})

test.each([
  ['refusal', { stop_details: { explanation: 'no' } }, 'the model declined: no'],
  ['refusal', { stop_details: null }, 'the model declined'],
  ['max_tokens', {}, "the plan didn't fit in 10 tokens"]
])('%s is an error that says why and what it cost', (reason, values, message) => {
  const error = errorOf({ stop_reason: reason, ...values })
  expect(error).toBeInstanceOf(PlanModelError)
  expect(error).toMatchObject({ ...spent, name: 'PlanModelError', reason, message })
})
