import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { withSetting } from '../database/withSetting.ts'
import { hashToken } from './hashToken.ts'
import { lifetimes } from './lifetimes.ts'

/**
 * Whose session a token is, or null when there's none or it ran out.
 * @param pool - Connections as a member of sync_app.
 * @param token - The token from the cookie.
 */
export const findSession = (pool: Pool, token: string): Promise<UUID | null> => {
  const hash = hashToken(token)
  return withSetting(pool, 'sync.session', hash, async client => {
    const { rows: [found] } = await client.query<{ account: UUID, stale: boolean }>(
      `select account, last_used < now() - interval '1 day' as stale from sessions
       where token_hash = decode($1, 'hex')
         and last_used >= now() - make_interval(days => $2) and created_at >= now() - make_interval(days => $3)
         and (not is_shared or created_at >= now() - make_interval(hours => $4))`,
      [hash, lifetimes.unused, lifetimes.most, lifetimes.shared])
    // Once a day is enough, and saves a write on every request
    if (found?.stale) await client.query("update sessions set last_used = now() where token_hash = decode($1, 'hex')", [hash])
    return found?.account ?? null
  })
}
