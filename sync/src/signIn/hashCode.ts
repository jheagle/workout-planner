import { hashToken } from '../sessions/hashToken.ts'

/**
 * What the database keeps of a code. A code alone is short enough to guess from its hash, so the request is in it too:
 * only the device that asked has that.
 */
export const hashCode = (request: string, code: string): string => hashToken(`${request} ${code}`)
