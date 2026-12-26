import type { IncomingMessage } from 'node:http'
import { Refused } from './Refused.ts'

/**
 * A request's JSON body.
 * @param request - The request.
 * @param most - The most bytes to read. It stops there, whatever the request says its length is.
 * @throws {Refused} When it's larger, isn't sent as JSON, or can't be parsed.
 */
export const readBody = async (request: IncomingMessage, most: number): Promise<unknown> => {
  // Another site's page can't send this type without asking first (CORS), and the server never says yes
  if (request.headers['content-type']?.split(';')[0]?.trim().toLowerCase() !== 'application/json') {
    throw new Refused(415, 'Send JSON')
  }
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length
    if (size > most) throw new Refused(413, 'Too much at once')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new Refused(400, "This isn't JSON")
  }
}
