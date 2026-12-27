import type { Pool, PoolClient } from 'pg'

/**
 * Run some queries, all or none, with a setting the database's rules look at (schema.sql).
 * @param pool - Connections as a member of sync_app.
 * @param name - The setting: whose rows, or which session.
 * @param value - Its value.
 * @param task - The queries.
 */
export const withSetting = async <T>(
  pool: Pool, name: 'sync.account' | 'sync.session', value: string, task: (client: PoolClient) => Promise<T>
): Promise<T> => {
  const client = await pool.connect()
  let broken = false
  try {
    await client.query('begin')
    // "true": for this transaction only, so the connection's next user doesn't get it
    await client.query('select set_config($1, $2, true)', [name, value])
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
