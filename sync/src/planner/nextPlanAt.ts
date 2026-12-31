import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { caps } from './caps.ts'

/**
 * When an account can have its next plan made.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose plans.
 * @returns Null for now.
 */
export const nextPlanAt = (pool: Pool, account: UUID): Promise<Date | null> => asAccount(pool, account, async client => {
  // With all of them made, the oldest one that still counts has to be long enough ago
  const { rows: [row] } = await client.query<{ next: Date }>(
    `select made_at + make_interval(days => $2) as next from plans_made
     where account = $1 and made_at > now() - make_interval(days => $2) order by made_at desc offset $3 limit 1`,
    [account, caps.days, caps.plans - 1])
  return row?.next ?? null
})
