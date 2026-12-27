import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Pool } from 'pg'
import { addEntries } from '../entries/addEntries.ts'
import { limits } from '../entries/limits.ts'
import { listEntries } from '../entries/listEntries.ts'
import { readEntries } from '../entries/readEntries.ts'
import { endSession } from '../sessions/endSession.ts'
import { findSession } from '../sessions/findSession.ts'
import { readSessionCookie } from '../sessions/readSessionCookie.ts'
import { sessionCookie } from '../sessions/sessionCookie.ts'
import { readBody } from './readBody.ts'
import { Refused } from './Refused.ts'

export type SyncOptions = {
  /** Connections as a member of sync_app. */
  pool: Pool,
  /** Told about a failure that isn't the request's fault: a code, never what was sent. */
  report?: (code: string) => void
}

const wholeNumber = (text: string | null, otherwise: number, least: number): number => {
  if (text === null) return otherwise
  const number = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(number) || number < least) throw new Refused(400, 'after and limit are whole numbers')
  return number
}

const answer = async (request: IncomingMessage, response: ServerResponse, pool: Pool): Promise<unknown> => {
  const { pathname, searchParams } = new URL(request.url ?? '/', 'http://localhost')
  const token = readSessionCookie(request.headers.cookie)
  if (pathname === '/session') {
    if (request.method !== 'DELETE') throw new Refused(405, 'Only DELETE')
    if (token) await endSession(pool, token)
    response.setHeader('set-cookie', sessionCookie(null))
    return {}
  }
  if (pathname !== '/entries') throw new Refused(404, 'Not found')
  const account = token && await findSession(pool, token)
  if (!account) throw new Refused(401, 'Sign in first')
  if (request.method === 'POST') {
    return { last: await addEntries(pool, account, readEntries(await readBody(request, limits.body))) }
  }
  if (request.method === 'GET') {
    const { entries, more } = await listEntries(
      pool, account, wholeNumber(searchParams.get('after'), 0, 0), wholeNumber(searchParams.get('limit'), limits.entries, 1))
    return { entries: entries.map(entry => ({ ...entry, iv: entry.iv.toString('base64'), data: entry.data.toString('base64') })), more }
  }
  throw new Refused(405, 'Only GET and POST')
}

const send = (response: ServerResponse, status: number, body: unknown): void => {
  response.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff'
  })
  response.end(JSON.stringify(body))
}

/**
 * The sync server: `POST /entries` stores an account's new entries, `GET /entries?after=<place>` lists the ones after
 * a place, and `DELETE /session` signs the device out. Not listening yet.
 */
export const createSyncServer = (options: SyncOptions): Server => {
  const server = createServer((request, response) => {
    answer(request, response, options.pool).then(
      body => { send(response, 200, body) },
      (error: unknown) => {
        // The rest of a refused body isn't read, so this connection can't take another request
        if (!request.complete) response.setHeader('connection', 'close')
        if (error instanceof Refused) {
          send(response, error.status, { error: error.message })
          return
        }
        // Only the code: a database error's text can hold the values that were sent
        const code = error instanceof Error && 'code' in error ? String(error.code) : 'unknown'
        ;(options.report ?? (text => { console.error(`Sync request failed: ${text}`) }))(code)
        send(response, 500, { error: 'Something went wrong' })
      })
  })
  server.headersTimeout = 10_000
  server.requestTimeout = 30_000
  return server
}
