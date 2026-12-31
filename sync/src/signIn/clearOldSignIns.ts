import type { Pool } from 'pg'

/**
 * Remove every sign-in link older than an hour, with its email address, and every session that ran out. Without this they wait
 * until somebody asks for a link, or signs in to that account again.
 * @param pool - Connections as a member of sync_app.
 */
export const clearOldSignIns = async (pool: Pool): Promise<void> => {
  await pool.query('select clear_old_sign_ins()')
}
