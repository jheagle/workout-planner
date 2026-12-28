import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'

/**
 * Delete an account with everything kept for it: its email address, entries, locked key, sign-in links, and the sessions of
 * all its devices. It can't be undone.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 */
export const deleteAccount = async (pool: Pool, account: UUID): Promise<void> => {
  // Takes the account from asAccount, not from here
  await asAccount(pool, account, client => client.query('select delete_own_account()'))
}
