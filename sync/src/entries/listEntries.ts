import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { limits } from './limits.ts'
import type { PlacedEntry } from './types.ts'

/**
 * An account's entries after a place, in the order they arrived, from all its devices.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose.
 * @param after - The place of the last entry the device has; 0 for everything.
 * @param limit - The most entries to give. Large ones can make it fewer (limits.page), but never none.
 * @returns The entries, and whether there are more to ask for.
 */
export const listEntries = (
  pool: Pool, account: UUID, after = 0, limit = limits.entries
): Promise<{ entries: PlacedEntry[], more: boolean }> =>
  asAccount(pool, account, async client => {
    const { rows } = await client.query<Omit<PlacedEntry, 'place'> & { place: string, newest: string }>(
      `select place, device, number, iv, data, (select last from accounts where id = $1) as newest
       from (
         select *, sum(octet_length(data)) over (order by place) - octet_length(data) as before
         from (select * from entries where account = $1 and place > $2 order by place limit $3) as next
       ) as sized
       where before < $4
       order by place`,
      [account, after, Math.min(limit, limits.entries), limits.page])
    const last = rows.at(-1)
    return {
      entries: rows.map(({ place, device, number, iv, data }) => ({ place: Number(place), device, number, iv, data })),
      more: last !== undefined && Number(last.newest) > Number(last.place)
    }
  })
