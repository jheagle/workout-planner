import { createHash } from 'node:crypto'

/**
 * What the database keeps of a session's token, in hex. A plain hash is enough: a token is 32 random bytes, so unlike a
 * password it can't be guessed from its hash.
 * @param token - The token from the cookie.
 */
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')
