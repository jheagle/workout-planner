import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import type { Passkey } from './types.ts'

/**
 * An account's passkeys, the oldest first.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 */
export const listPasskeys = (pool: Pool, account: UUID): Promise<Passkey[]> =>
  asAccount(pool, account, async client => {
    const { rows } = await client.query<Omit<Passkey, 'id'> & { id: Buffer }>(
      `select id, data is not null as "canUnlock", created_at as "createdAt", last_used as "lastUsed"
         from passkeys where account = $1 order by created_at, id`, [account])
    return rows.map(passkey => ({ ...passkey, id: passkey.id.toString('base64url') }))
  })
