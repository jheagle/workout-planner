import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'

/**
 * An account's own email address, for the app to show who is signed in.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 */
export const readAccountEmail = (pool: Pool, account: UUID): Promise<string | null> =>
  asAccount(pool, account, async client => {
    const { rows: [found] } = await client.query<{ email: string }>('select email from accounts where id = $1', [account])
    return found?.email ?? null
  })
