import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { caps } from './caps.ts'
import type { FullCap, Reservation } from './types.ts'

const micros = (dollars: number): number => Math.ceil(dollars * 1e6)

/**
 * Put aside the most a request can cost, before it's sent. So requests at the same time can't go over a cap together, and when the
 * server stops halfway, the money still counts as spent.
 * @param pool - Connections as a member of sync_app.
 * @param account - Who asks for the plan.
 * @param dollars - mostCost of the request.
 * @returns What was put aside, for settleCost, or the cap that has no room for it.
 */
export const reserveCost = (pool: Pool, account: UUID, dollars: number): Promise<Reservation | FullCap> =>
  asAccount(pool, account, async client => {
    const asked = micros(dollars)
    const { rows: [row] } = await client.query<{ month: string, full_cap: FullCap | null }>(
      'select month::text, full_cap from reserve_plan_cost($1, $2, $3)', [asked, micros(caps.account), micros(caps.app)])
    if (!row) throw new Error('reserve_plan_cost gave nothing')
    return row.full_cap ?? { month: row.month, micros: asked }
  })
