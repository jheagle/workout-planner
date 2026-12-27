import { Refused } from '../http/Refused.ts'
import { readField } from './readField.ts'

/** Plain letters only: some others turn into them in lowercase, which would make two people's addresses the same. */
const email = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/i
const LONGEST = 254

/**
 * The email address in a request's body, in lowercase: `{ "email": "..." }`.
 * @param body - The body, parsed.
 * @throws {Refused} When it isn't one.
 */
export const readEmail = (body: unknown): string => {
  const text = readField(body, 'email')?.trim() ?? ''
  if (text.length > LONGEST || !email.test(text)) throw new Refused(400, "This doesn't look like an email address")
  return text.toLowerCase()
}
