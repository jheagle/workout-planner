import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { Refused } from '../http/Refused.ts'
import type { RecoveryLock } from './types.ts'

/**
 * Keep an account's locked data key. An account has one data key, so the first device to send one decides, and it's never
 * replaced. Sending the same one again is fine, for a device that got no answer.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 * @param lock - The data key, locked with the recovery key.
 * @throws {Refused} When another one is kept already: that is the key to use.
 */
export const addRecoveryLock = (pool: Pool, account: UUID, { iv, data }: RecoveryLock): Promise<void> =>
  asAccount(pool, account, async client => {
    // Two devices at once: the second waits here for the first, and then finds its key
    await client.query('insert into recovery_locks (account, iv, data) values ($1, $2, $3) on conflict (account) do nothing', [account, iv, data])
    const { rowCount } = await client.query('select 1 from recovery_locks where account = $1 and iv = $2 and data = $3', [account, iv, data])
    if (!rowCount) throw new Refused(409, 'This account has a key already')
  })
