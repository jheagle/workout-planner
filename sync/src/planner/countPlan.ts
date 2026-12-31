import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { caps } from './caps.ts'

/**
 * Count a plan that was made for an account. Those too old to count are forgotten.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose plan.
 * @param id - The request's. Counting it again changes nothing.
 */
export const countPlan = (pool: Pool, account: UUID, id: UUID): Promise<void> => asAccount(pool, account, async client => {
  await client.query('delete from plans_made where account = $1 and made_at <= now() - make_interval(days => $2)', [account, caps.days])
  await client.query('insert into plans_made (account, id) values ($1, $2) on conflict do nothing', [account, id])
})
