import { canonicalJson } from './canonicalJson.ts'
import type { Change } from './types.ts'

/**
 * A change's hash (SHA-256, in hex), which the next change on its device holds.
 * @param change - The whole change, its own previous hash included: that is what makes it a chain.
 */
export const hashChange = async (change: Change): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonicalJson(change)))
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('')
}
