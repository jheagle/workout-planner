import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import type { Reservation } from './types.ts'

/**
 * Count what a request really cost, in place of what was put aside for it.
 * @param pool - Connections as a member of sync_app.
 * @param account - Who asked for the plan.
 * @param reservation - From reserveCost.
 * @param dollars - usageCost of the reply. When that isn't known (null), all that was put aside stays counted.
 */
export const settleCost = async (pool: Pool, account: UUID, { month, micros }: Reservation, dollars: number | null): Promise<void> => {
  if (dollars === null) return
  await asAccount(pool, account, client => client.query('select settle_plan_cost($1, $2, $3)', [month, micros, Math.ceil(dollars * 1e6)]))
}
