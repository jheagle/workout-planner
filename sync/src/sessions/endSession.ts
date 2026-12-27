import type { Pool } from 'pg'
import { withSetting } from '../database/withSetting.ts'
import { hashToken } from './hashToken.ts'

/**
 * Sign one device out. Fine when the session is already gone.
 * @param pool - Connections as a member of sync_app.
 * @param token - The token from its cookie.
 */
export const endSession = async (pool: Pool, token: string): Promise<void> => {
  const hash = hashToken(token)
  await withSetting(pool, 'sync.session', hash, client =>
    client.query("delete from sessions where token_hash = decode($1, 'hex')", [hash]))
}
