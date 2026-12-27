import { randomBytes } from 'node:crypto'
import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { hashToken } from './hashToken.ts'
import { lifetimes } from './lifetimes.ts'

/**
 * Sign an account in on one more device. Its sessions that ran out are removed.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose, once they have proved it.
 * @returns The token for the device's cookie. This is the only time it's known.
 */
export const createSession = (pool: Pool, account: UUID): Promise<string> =>
  asAccount(pool, account, async client => {
    const token = randomBytes(32).toString('base64url')
    await client.query(
      `delete from sessions where account = $1
         and (last_used < now() - make_interval(days => $2) or created_at < now() - make_interval(days => $3))`,
      [account, lifetimes.unused, lifetimes.most])
    await client.query("insert into sessions (token_hash, account) values (decode($1, 'hex'), $2)", [hashToken(token), account])
    return token
  })
