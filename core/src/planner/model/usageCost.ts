import { isRecord } from '../../utilities/isRecord.ts'
import { PRICES } from './prices.ts'
import type { ModelUsage } from './types.ts'

const attemptCost = (usage: Record<string, unknown>, model: string): number | null => {
  const price = PRICES[model]
  if (!price) return null
  const tokens = (name: string): number => typeof usage[name] === 'number' ? usage[name] : 0
  const [fresh, written, read] = [tokens('input_tokens'), tokens('cache_creation_input_tokens'), tokens('cache_read_input_tokens')]
  const { input, output, cacheWrite, cacheRead } = price.long && fresh + written + read > price.long.over ? price.long : price
  return (fresh * input + tokens('output_tokens') * output + written * cacheWrite + read * cacheRead) / 1e6
}

/**
 * What one reply cost in dollars. When a model declined and another took over, both are paid for: each attempt is in
 * usage.iterations, with its own model.
 * @param usage - The API's usage.
 * @param model - The one that answered.
 * @param isBatch - Through the Message Batches API: every token at half price.
 * @returns Null when a model that worked on it has no price here.
 */
export const usageCost = (usage: ModelUsage | null | undefined, model: string, isBatch = false): number | null => {
  const read: Record<string, unknown> = { ...usage }
  const attempts = Array.isArray(read.iterations) ? read.iterations.filter(isRecord) : []
  const costs = attempts.length
    ? attempts.map(attempt => attemptCost(attempt, typeof attempt.model === 'string' ? attempt.model : model))
    : [attemptCost(read, model)]
  let total = 0
  for (const cost of costs) {
    if (cost === null) return null
    total += cost
  }
  return total * (isBatch ? 0.5 : 1)
}
