import type { Pool } from 'pg'
import { Refused } from '../http/Refused.ts'
import { hashToken } from '../sessions/hashToken.ts'
import { readCode } from './code.ts'
import { hashCode } from './hashCode.ts'
import { limits } from './limits.ts'
import type { SignedIn } from './types.ts'

/**
 * Whose a typed code is. It works once, only with the request of the device that asked for it, and only for a few tries.
 * @param pool - Connections as a member of sync_app.
 * @param request - What the device got when it asked (sendLink).
 * @param typed - The code, as typed.
 * @throws {Refused} When it's wrong, was used, is too old, or was tried too often. Which one isn't said.
 */
export const useCode = async (pool: Pool, request: string, typed: string): Promise<SignedIn> => {
  const { rows: [found] } = await pool.query<SignedIn>(
    "select account, email from use_sign_in_code(decode($1, 'hex'), decode($2, 'hex'), $3, $4)",
    [hashToken(request), hashCode(request, readCode(typed)), limits.minutes, limits.perCode])
  if (!found) throw new Refused(401, "This code isn't right, or doesn't work anymore. Check it, or ask for a new one")
  return found
}
