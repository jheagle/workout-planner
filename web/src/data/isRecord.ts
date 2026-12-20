/**
 * Whether a value is an object whose fields can be looked at, for checking data from outside.
 * @param value - Anything, such as parsed JSON.
 */
export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
