import { parsePlan } from './parsePlan.ts'
import { PlanModelError } from './PlanModelError.ts'
import type { ModelResponse, PlanReply } from './types.ts'

/**
 * The plan in a finished message.
 * @param response
 * @param maxTokens - what it could use at most, for the error
 * @throws PlanModelError when the model declined or was cut off
 */
export const readReply = ({ model, content, usage, stop_reason: reason, stop_details: details }: ModelResponse, maxTokens: number): PlanReply => {
  if (reason === 'refusal') {
    throw new PlanModelError('refusal', `the model declined${details?.explanation ? `: ${details.explanation}` : ''}`, { usage, model })
  }
  if (reason === 'max_tokens') {
    throw new PlanModelError('max_tokens', `the plan didn't fit in ${String(maxTokens)} tokens`, { usage, model })
  }
  const text = content.map(block => block.type === 'text' ? block.text ?? '' : '').join('')
  return { plan: parsePlan(text), content, usage, model }
}
