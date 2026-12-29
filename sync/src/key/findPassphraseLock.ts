import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import type { PassphraseLock } from './types.ts'

/**
 * An account's data key, locked with its passphrase, or null when it has none.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 */
export const findPassphraseLock = (pool: Pool, account: UUID): Promise<PassphraseLock | null> =>
  asAccount(pool, account, async client => {
    const { rows: [found] } = await client.query<PassphraseLock>(
      'select salt, memory, passes, iv, data from passphrase_locks where account = $1', [account])
    return found ?? null
  })
