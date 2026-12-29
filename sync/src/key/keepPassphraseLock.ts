import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { Refused } from '../http/Refused.ts'
import type { PassphraseLock } from './types.ts'

/**
 * Keep an account's data key, locked with a passphrase. An account has one: a new passphrase takes the old one's place.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 * @param lock - The data key, locked with the passphrase, and how that was stretched.
 * @throws {Refused} When the account has no recovery key yet: a forgotten passphrase would lose everything.
 */
export const keepPassphraseLock = (pool: Pool, account: UUID, { salt, memory, passes, iv, data }: PassphraseLock): Promise<void> =>
  asAccount(pool, account, async client => {
    const { rowCount } = await client.query('select 1 from recovery_locks where account = $1', [account])
    if (!rowCount) throw new Refused(409, 'Make a recovery key first')
    await client.query(`insert into passphrase_locks (account, salt, memory, passes, iv, data) values ($1, $2, $3, $4, $5, $6)
      on conflict (account) do update set salt = excluded.salt, memory = excluded.memory, passes = excluded.passes,
        iv = excluded.iv, data = excluded.data, created_at = now()`, [account, salt, memory, passes, iv, data])
  })
