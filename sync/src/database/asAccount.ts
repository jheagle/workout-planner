import type { Pool, PoolClient } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'

/**
 * Run some queries for one account, all or none. The database shows them only that account's rows (schema.sql).
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the sign-in, never from what was sent.
 * @param task - The queries.
 */
export const asAccount = async <T>(pool: Pool, account: UUID, task: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await pool.connect()
  let broken = false
  try {
    await client.query('begin')
    // "true": for this transaction only, so the connection's next user doesn't get it
    await client.query("select set_config('sync.account', $1, true)", [account])
    const result = await task(client)
    await client.query('commit')
    return result
  } catch (error) {
    await client.query('rollback').catch(() => { broken = true })
    throw error
  } finally {
    client.release(broken)
  }
}
