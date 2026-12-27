import type { Pool, PoolClient } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { withSetting } from './withSetting.ts'

/**
 * Run some queries for one account, all or none. The database shows them only that account's rows (schema.sql).
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the sign-in, never from what was sent.
 * @param task - The queries.
 */
export const asAccount = <T>(pool: Pool, account: UUID, task: (client: PoolClient) => Promise<T>): Promise<T> =>
  withSetting(pool, 'sync.account', account, task)
