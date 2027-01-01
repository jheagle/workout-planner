import Anthropic from '@anthropic-ai/sdk'

/** No connection was made, so nothing went out. */
const notConnected = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'UND_ERR_CONNECT_TIMEOUT'])

const codesOf = (error: unknown): string[] => error instanceof Error
  ? [...'code' in error ? [String(error.code)] : [], ...codesOf(error.cause)]
  : []

/**
 * Whether a failed request cost nothing for sure: the API refused it with an error status, or it was never reached. One that broke off
 * later may have been paid for.
 * @param error - From the SDK.
 */
export const neverSent = (error: unknown): boolean => {
  if (error instanceof Anthropic.APIConnectionError) return codesOf(error).some(code => notConnected.has(code))
  return error instanceof Anthropic.APIError && typeof error.status === 'number' && error.status >= 400
}
