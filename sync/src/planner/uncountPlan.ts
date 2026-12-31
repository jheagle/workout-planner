import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'

/**
 * Give a plan back that turned out to be no good, so the account can ask for another one.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose plan.
 * @param id - The request's.
 */
export const uncountPlan = async (pool: Pool, account: UUID, id: UUID): Promise<void> => {
  await asAccount(pool, account, client => client.query('delete from plans_made where account = $1 and id = $2', [account, id]))
}
