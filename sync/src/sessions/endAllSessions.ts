import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'

/**
 * Sign an account out on every device, for a lost phone.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose.
 */
export const endAllSessions = async (pool: Pool, account: UUID): Promise<void> => {
  await asAccount(pool, account, client => client.query('delete from sessions where account = $1', [account]))
}
