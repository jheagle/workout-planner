import type { RegistrationResponseJSON } from '@simplewebauthn/server'
import { verifyRegistrationResponse } from '@simplewebauthn/server'
import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { Refused } from '../http/Refused.ts'
import type { Challenges } from './createChallenges.ts'
import { limits } from './limits.ts'
import type { PasskeyLock, Site } from './types.ts'

/**
 * Keep a new passkey, to sign this account in with.
 * @param pool - Connections as a member of sync_app.
 * @param account - Whose. Only ever from the session.
 * @param made - What the browser gave when it was made, as sent.
 * @param lock - The data key, locked with the passkey's secret, or null when it has none.
 * @param site - The app's site.
 * @param challenges - The ones we gave.
 * @throws {Refused} When it's not a passkey made just now for this site, is kept already, or is one too many.
 */
export const addPasskey = async (
  pool: Pool, account: UUID, made: unknown, lock: PasskeyLock, site: Site, challenges: Challenges
): Promise<void> => {
  const { registrationInfo } = await verifyRegistrationResponse({
    // It checks what it's given, and throws when something is missing
    response: made as RegistrationResponseJSON,
    expectedChallenge: challenges.use,
    expectedOrigin: site.origin,
    expectedRPID: site.domain
  }).catch(() => ({ registrationInfo: undefined }))
  if (!registrationInfo) throw new Refused(400, "This passkey can't be used. Try again")
  const { id, publicKey, counter } = registrationInfo.credential
  await asAccount(pool, account, async client => {
    // One at a time for each account, so two can't both be the last one allowed
    await client.query('select 1 from accounts where id = $1 for update', [account])
    const { rows: [row] } = await client.query<{ count: number }>('select count(*)::int as count from passkeys where account = $1', [account])
    if ((row?.count ?? 0) >= limits.perAccount) throw new Refused(409, 'This account has too many passkeys. Remove one first')
    const { rowCount } = await client.query(
      `insert into passkeys (id, account, public_key, counter, iv, data) values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing`,
      [Buffer.from(id, 'base64url'), account, publicKey, counter, lock?.iv, lock?.data])
    if (!rowCount) throw new Refused(409, 'This passkey is kept already')
  })
}
