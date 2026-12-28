import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import type { RecoveryLock } from './types.ts'

/**
 * An account's locked data key, or null when no device has made one yet.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 */
export const findRecoveryLock = (pool: Pool, account: UUID): Promise<RecoveryLock | null> =>
  asAccount(pool, account, async client => {
    const { rows: [found] } = await client.query<RecoveryLock>('select iv, data from recovery_locks where account = $1', [account])
    return found ?? null
  })
