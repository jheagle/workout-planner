import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'

const REFUSALS: Partial<Record<number, TextKey>> = { 401: 'passkey.wrong', 409: 'passkey.tooMany', 429: 'account.tooMany' }

/** What to say when something with a passkey didn't work. */
export const passkeyProblem = (error: unknown): TextKey => {
  if (error instanceof ServerRefusal) return REFUSALS[error.status] ?? 'account.unreachable'
  // What fetch throws without a connection
  if (error instanceof TypeError) return 'account.unreachable'
  const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : ''
  // The browser doesn't say whether someone stopped it, waited too long, or has no passkey here
  if (name === 'NotAllowedError' || name === 'AbortError') return 'passkey.stopped'
  if (name === 'InvalidStateError') return 'passkey.already'
  // Password managers answer for the browser, with errors of their own. This is the only place that tells which
  console.warn("The passkey didn't work:", error)
  return 'passkey.failed'
}
