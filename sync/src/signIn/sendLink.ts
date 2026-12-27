import { randomBytes } from 'node:crypto'
import type { Pool } from 'pg'
import { Refused } from '../http/Refused.ts'
import { hashToken } from '../sessions/hashToken.ts'
import { makeCode } from './code.ts'
import { hashCode } from './hashCode.ts'
import { limits } from './limits.ts'
import { signInMail } from './signInMail.ts'
import type { SendMail } from './types.ts'

/**
 * Email someone a link and a code to sign in with. It doesn't look whether they have an account, so nothing here can tell.
 * @param pool - Connections as a member of sync_app.
 * @param email - Who asked, from readEmail.
 * @param app - Where the app is.
 * @param sendMail - Delivers it.
 * @returns The request, for the device that asked: its code only works together with this.
 * @throws {Refused} After too many.
 */
export const sendLink = async (pool: Pool, email: string, app: string, sendMail: SendMail): Promise<string> => {
  const [token, request] = [randomBytes(32).toString('base64url'), randomBytes(32).toString('base64url')]
  const code = makeCode()
  const { rows: [added] } = await pool.query<{ is_added: boolean }>(
    "select add_sign_in_link(decode($1, 'hex'), decode($2, 'hex'), decode($3, 'hex'), $4, $5, $6) as is_added",
    [hashToken(token), hashToken(request), hashCode(request, code), email, limits.perEmail, limits.inAll])
  if (!added?.is_added) throw new Refused(429, 'Too many sign-in emails. Try again in an hour')
  await sendMail(signInMail(email, app, token, code))
  return request
}
