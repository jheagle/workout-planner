import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { Refused } from '../http/Refused.ts'
import { hashToken } from '../sessions/hashToken.ts'
import { limits } from './limits.ts'

/**
 * Whose a sign-in link is. It works once, and takes the other links of that address with it. The first one of an
 * address makes its account.
 * @param pool - Connections as a member of sync_app.
 * @param token - The token from the link.
 * @throws {Refused} When the link was used, is too old, or never was one.
 */
export const useLink = async (pool: Pool, token: string): Promise<{ account: UUID, email: string }> => {
  const { rows: [found] } = await pool.query<{ account: UUID, email: string }>(
    "select account, email from use_sign_in_link(decode($1, 'hex'), $2)", [hashToken(token), limits.minutes])
  if (!found) throw new Refused(401, 'This link was used already, or is too old. Ask for a new one')
  return found
}
