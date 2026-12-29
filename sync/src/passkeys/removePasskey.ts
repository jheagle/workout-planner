import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'

/**
 * Forget a passkey: it doesn't sign anyone in any more, and its locked key is gone. Devices that are signed in stay so. Fine
 * when it's gone already.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 * @param id - Which one, in base64url.
 */
export const removePasskey = async (pool: Pool, account: UUID, id: string): Promise<void> => {
  await asAccount(pool, account, client =>
    client.query('delete from passkeys where account = $1 and id = $2', [account, Buffer.from(id, 'base64url')]))
}
