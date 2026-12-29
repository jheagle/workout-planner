import type { AuthenticationResponseJSON } from '@simplewebauthn/server'
import { verifyAuthenticationResponse } from '@simplewebauthn/server'
import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { Refused } from '../http/Refused.ts'
import { readField } from '../signIn/readField.ts'
import type { Challenges } from './createChallenges.ts'
import type { PasskeySignIn, Site } from './types.ts'

type Found = { account: UUID, email: string, publicKey: Buffer, counter: string, iv: Buffer | null, data: Buffer | null }

/**
 * Whose passkey this is, once it has signed one of our challenges.
 * @param pool - Connections as a member of sync_app.
 * @param used - What the browser gave when it was used, as sent.
 * @param site - The app's site.
 * @param challenges - The ones we gave.
 * @throws {Refused} When we don't have it, or the signature isn't right. Which one isn't said.
 */
export const usePasskey = async (pool: Pool, used: unknown, site: Site, challenges: Challenges): Promise<PasskeySignIn> => {
  const id = readField(used, 'id') ?? ''
  const { rows: [found] } = await pool.query<Found>(
    'select account, email, public_key as "publicKey", counter, iv, data from find_passkey($1)', [Buffer.from(id, 'base64url')])
  const refused = new Refused(401, "This passkey didn't work. Try again, or sign in with your email address")
  if (!found) throw refused
  const checked = await verifyAuthenticationResponse({
    // It checks what it's given, and throws when something is missing
    response: used as AuthenticationResponseJSON,
    expectedChallenge: challenges.use,
    expectedOrigin: site.origin,
    expectedRPID: site.domain,
    credential: { id, publicKey: new Uint8Array(found.publicKey), counter: Number(found.counter) }
  }).catch(() => null)
  if (!checked?.verified) throw refused
  const { account, email, iv, data } = found
  await asAccount(pool, account, client => client.query(
    'update passkeys set counter = $1, last_used = now() where account = $2 and id = $3',
    [checked.authenticationInfo.newCounter, account, Buffer.from(id, 'base64url')]))
  return { account, email, lock: iv && data && { iv, data } }
}
