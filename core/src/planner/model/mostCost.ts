import { PRICES } from './prices.ts'

/**
 * The most one request can cost in dollars, before it's sent: every byte of the prompt as a token of its own, written to the cache,
 * and a reply that uses all its room.
 * @param model - The one that's asked.
 * @param promptBytes - The size of the prompt.
 * @param maxTokens - The room for the reply, thinking included.
 * @throws When the model has no price: then nobody could keep count of it.
 */
export const mostCost = (model: string, promptBytes: number, maxTokens: number): number => {
  const price = PRICES[model]
  if (!price) throw new Error(`${model} has no price in PRICES`)
  const { cacheWrite, output } = price.long && promptBytes > price.long.over ? price.long : price
  return (promptBytes * cacheWrite + maxTokens * output) / 1e6
}
