import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { Refused } from '../http/Refused.ts'
import { limits } from './limits.ts'
import type { Entry } from './types.ts'

/**
 * Store an account's new entries, all or none. Sending one again is fine: it's kept once, so a device that got no
 * answer can just try again.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose.
 * @param entries - Each device's entries have to carry on from its last one here, without a gap.
 * @returns The place of the account's newest entry.
 * @throws {Refused} For a gap, an entry that differs from the one stored under its number, or a full account.
 */
export const addEntries = (pool: Pool, account: UUID, entries: readonly Entry[]): Promise<number> =>
  asAccount(pool, account, async client => {
    // Locks the account until the commit, so its places are given out one request at a time. Without that a device
    // could see place 6 before place 5 is stored, ask for what comes after 6, and never get 5
    const { rows: [found] } = await client.query<{ last: string, bytes: string }>(
      'select last, bytes from accounts where id = $1 for update', [account])
    if (!found) throw new Refused(404, 'No such account')

    const sorted = [...entries].sort((a, b) => a.number - b.number)
    const devices = [...new Set(sorted.map(({ device }) => device))]
    const { rows: heads } = await client.query<{ device: UUID, last: number }>(
      'select device, max(number) as last from entries where account = $1 and device = any($2::uuid[]) group by device',
      [account, devices])
    const last = new Map(heads.map(head => [head.device, head.last]))

    const added: Entry[] = []
    const again: Entry[] = []
    for (const entry of sorted) {
      const { device, number } = entry
      const stored = heads.find(head => head.device === device)?.last ?? 0
      if (number <= stored) {
        again.push(entry)
        continue
      }
      const next = (last.get(device) ?? 0) + 1
      if (number < next) throw new Refused(400, `Number ${String(number)} of a device is in the request twice`)
      if (number > next) throw new Refused(409, `Number ${String(next)} of a device is missing: the next one sent is ${String(number)}`)
      last.set(device, number)
      added.push(entry)
    }

    if (again.length) {
      const { rows: [same] } = await client.query<{ count: number }>(
        `select count(*)::int as count from entries
         join unnest($2::uuid[], $3::int[], $4::bytea[], $5::bytea[]) as sent (device, number, iv, data)
           using (device, number, iv, data)
         where account = $1`,
        [account, again.map(({ device }) => device), again.map(({ number }) => number), again.map(({ iv }) => iv), again.map(({ data }) => data)])
      if (same?.count !== again.length) throw new Refused(409, 'A different entry is already stored under one of these numbers')
    }

    const place = Number(found.last)
    if (!added.length) return place
    const size = added.reduce((total, { data }) => total + data.length + limits.row, Number(found.bytes))
    if (size > limits.account) throw new Refused(413, 'This account is full')
    await client.query(
      `insert into entries (account, place, device, number, iv, data)
       select $1, $2::bigint + position, device, number, iv, data
       from unnest($3::uuid[], $4::int[], $5::bytea[], $6::bytea[]) with ordinality as sent (device, number, iv, data, position)`,
      [account, place, added.map(({ device }) => device), added.map(({ number }) => number), added.map(({ iv }) => iv), added.map(({ data }) => data)])
    await client.query('update accounts set last = $2, bytes = $3 where id = $1', [account, place + added.length, size])
    return place + added.length
  })
