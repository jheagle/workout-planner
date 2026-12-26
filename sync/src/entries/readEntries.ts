import type { UUID } from '../../../core/src/records/types.ts'
import { Refused } from '../http/Refused.ts'
import { limits } from './limits.ts'
import type { Entry } from './types.ts'

const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
/** AES-GCM adds 16 bytes to what it seals, so nothing sealed is shorter. */
const SEALED = 17
const LARGEST_NUMBER = 2 ** 31 - 1

const bytes = (value: unknown): Buffer | null => {
  if (typeof value !== 'string') return null
  const read = Buffer.from(value, 'base64')
  // Buffer skips what isn't base64, so check it gives the same text back
  return read.toString('base64') === value ? read : null
}

const readEntry = (value: unknown, index: number): Entry => {
  const { device, number, iv, data } = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>
  const wrong = (field: string): Refused => new Refused(400, `Entry ${String(index + 1)}: ${field} is missing or wrong`)
  if (typeof device !== 'string' || !uuid.test(device)) throw wrong('device')
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1 || number > LARGEST_NUMBER) throw wrong('number')
  const [ivBytes, dataBytes] = [bytes(iv), bytes(data)]
  if (ivBytes?.length !== 12) throw wrong('iv')
  if (!dataBytes || dataBytes.length < SEALED) throw wrong('data')
  if (dataBytes.length > limits.entry) throw new Refused(413, `Entry ${String(index + 1)} is too large`)
  return { device: device as UUID, number, iv: ivBytes, data: dataBytes }
}

/**
 * The entries in a request's body: `{ "entries": [{ device, number, iv, data }] }`, with iv and data in base64.
 * @param body - The body, parsed.
 * @throws {Refused} When it isn't that.
 */
export const readEntries = (body: unknown): Entry[] => {
  const list = typeof body === 'object' && body !== null && 'entries' in body ? body.entries : undefined
  if (!Array.isArray(list) || !list.length) throw new Refused(400, 'Send a list of entries')
  if (list.length > limits.entries) throw new Refused(413, `Send at most ${String(limits.entries)} entries at a time`)
  return list.map(readEntry)
}
