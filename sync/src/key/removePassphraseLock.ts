import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'

/**
 * Forget an account's passphrase: it doesn't open the data any more. Fine when there's none.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 */
export const removePassphraseLock = async (pool: Pool, account: UUID): Promise<void> => {
  await asAccount(pool, account, client => client.query('delete from passphrase_locks where account = $1', [account]))
}
