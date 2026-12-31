type TokenPrices = {
  input: number,
  output: number,
  /** To the 5-minute cache. */
  cacheWrite: number,
  cacheRead: number
}

/**
 * Dollars per million tokens, by model. From Anthropic's price list, 2026-12-31. Opus 5 and 4.8 are here because the refusal
 * fallback can answer with them.
 */
export const PRICES: Partial<Record<string, TokenPrices & {
  /** A request whose prompt is over this many tokens, the cached ones included, costs more, all of it. */
  long?: TokenPrices & { over: number }
}>> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  'claude-haiku-5-5': {
    input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01,
    long: { over: 100_000, input: 0.5, output: 2.5, cacheWrite: 0.625, cacheRead: 0.05 }
  },
  'claude-opus-5': { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 },
  'claude-opus-4-8': { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 }
}
