import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { hashToken } from './hashToken.ts'

/**
 * Sign an account out on every device but this one, for a lost phone.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 * @param token - The token from this device's cookie.
 */
export const endOtherSessions = async (pool: Pool, account: UUID, token: string): Promise<void> => {
  await asAccount(pool, account, client =>
    client.query("delete from sessions where account = $1 and token_hash <> decode($2, 'hex')", [account, hashToken(token)]))
}
