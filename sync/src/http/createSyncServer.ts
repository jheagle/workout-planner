import { createServer } from 'node:http'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { deleteAccount } from '../account/deleteAccount.ts'
import { addEntries } from '../entries/addEntries.ts'
import { limits } from '../entries/limits.ts'
import { listEntries } from '../entries/listEntries.ts'
import { readEntries } from '../entries/readEntries.ts'
import { addRecoveryLock } from '../key/addRecoveryLock.ts'
import { findPassphraseLock } from '../key/findPassphraseLock.ts'
import { findRecoveryLock } from '../key/findRecoveryLock.ts'
import { keepPassphraseLock } from '../key/keepPassphraseLock.ts'
import { parsePassphraseLock } from '../key/parsePassphraseLock.ts'
import { parseRecoveryLock } from '../key/parseRecoveryLock.ts'
import { removePassphraseLock } from '../key/removePassphraseLock.ts'
import type { PassphraseLock, RecoveryLock } from '../key/types.ts'
import { addPasskey } from '../passkeys/addPasskey.ts'
import { createChallenges } from '../passkeys/createChallenges.ts'
import type { Challenges } from '../passkeys/createChallenges.ts'
import { limits as passkeyLimits } from '../passkeys/limits.ts'
import { listPasskeys } from '../passkeys/listPasskeys.ts'
import { removePasskey } from '../passkeys/removePasskey.ts'
import type { Site } from '../passkeys/types.ts'
import { usePasskey } from '../passkeys/usePasskey.ts'
import { answerPlans } from '../planner/answerPlans.ts'
import type { Planner } from '../planner/types.ts'
import { createSession } from '../sessions/createSession.ts'
import { endOtherSessions } from '../sessions/endOtherSessions.ts'
import { endSession } from '../sessions/endSession.ts'
import { findSession } from '../sessions/findSession.ts'
import { readAccountEmail } from '../sessions/readAccountEmail.ts'
import { readSessionCookie } from '../sessions/readSessionCookie.ts'
import { sessionCookie } from '../sessions/sessionCookie.ts'
import { limits as signInLimits } from '../signIn/limits.ts'
import { readEmail } from '../signIn/readEmail.ts'
import { readField } from '../signIn/readField.ts'
import { sendLink } from '../signIn/sendLink.ts'
import type { SendMail } from '../signIn/types.ts'
import { useCode } from '../signIn/useCode.ts'
import { useLink } from '../signIn/useLink.ts'
import { logLine } from './logLine.ts'
import { makeReference } from './makeReference.ts'
import { networkOf } from './networkOf.ts'
import { rateLimit } from './rateLimit.ts'
import { readBody } from './readBody.ts'
import { Refused } from './Refused.ts'

export type SyncOptions = {
  /** Connections as a member of sync_app. */
  pool: Pool,
  /** Where the app is, for the link in a sign-in email. */
  app: string,
  /** Delivers the sign-in emails. */
  sendMail: SendMail,
  /** Makes the plans. Without one, there's no `/plans`. */
  planner?: Planner,
  /** Whether our own proxy is in front of it (networkOf). */
  isBehindProxy?: boolean,
  /** Gets a line for each request (logLine). */
  log?: (line: string) => void
}

const wholeNumber = (text: string | null, otherwise: number, least: number): number => {
  if (text === null) return otherwise
  const number = Number(text)
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(number) || number < least) throw new Refused(400, 'after and limit are whole numbers')
  return number
}

/** Count a network's requests for a link, its tries of one, and its requests for a passkey's challenge. */
type Counts = Record<'asked' | 'tried' | 'challenged', (network: string) => void>

/** A field of a parsed body, whatever it is. */
const fieldOf = (body: unknown, field: string): unknown =>
  typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[field] : undefined

const writeLock = (lock: RecoveryLock | null) => lock && { iv: lock.iv.toString('base64'), data: lock.data.toString('base64') }
const writePassphraseLock = (lock: PassphraseLock | null) =>
  lock && { ...writeLock(lock), salt: lock.salt.toString('base64'), memory: lock.memory, passes: lock.passes }

const answer = async (
  request: IncomingMessage, response: ServerResponse, { pool, app, sendMail, planner, isBehindProxy = false }: SyncOptions, counts: Counts,
  challenges: Challenges
): Promise<unknown> => {
  const url = new URL(request.url ?? '/', 'http://localhost')
  const { pathname, searchParams } = url
  const token = readSessionCookie(request.headers.cookie)
  const startSession = async (account: UUID, body: unknown): Promise<void> => {
    // The device may be signed in already, maybe as someone else
    if (token) await endSession(pool, token)
    const isShared = fieldOf(body, 'isShared') === true
    response.setHeader('set-cookie', sessionCookie(await createSession(pool, account, isShared), isShared))
  }
  if (pathname === '/sign-in') {
    if (request.method !== 'POST') throw new Refused(405, 'Only POST')
    counts.asked(networkOf(request, isBehindProxy))
    return { request: await sendLink(pool, readEmail(await readBody(request, signInLimits.body)), app, sendMail) }
  }
  if (pathname === '/passkeys/challenge') {
    if (request.method !== 'POST') throw new Refused(405, 'Only POST')
    counts.challenged(networkOf(request, isBehindProxy))
    return { challenge: challenges.give() }
  }
  const site: Site = { origin: app, domain: new URL(app).hostname }
  if (pathname === '/session') {
    if (request.method === 'GET') {
      const account = token && await findSession(pool, token)
      return { email: account ? await readAccountEmail(pool, account) : null }
    }
    if (request.method === 'POST') {
      counts.tried(networkOf(request, isBehindProxy))
      const body = await readBody(request, passkeyLimits.body)
      const passkey = fieldOf(body, 'passkey')
      if (passkey) {
        const { account, email, lock } = await usePasskey(pool, passkey, site, challenges)
        await startSession(account, body)
        return { email, account, lock: writeLock(lock) }
      }
      const [linkToken, asked, code] = ['token', 'request', 'code'].map(field => readField(body, field) ?? '') as [string, string, string]
      const { account, email } = await (linkToken ? useLink(pool, linkToken) : useCode(pool, asked, code))
      await startSession(account, body)
      return { email }
    }
    if (request.method !== 'DELETE') throw new Refused(405, 'Only GET, POST and DELETE')
    if (token) await endSession(pool, token)
    response.setHeader('set-cookie', sessionCookie(null))
    return {}
  }
  const isPlans = planner && ['/plans', '/plans/errors'].includes(pathname)
  if (!isPlans && !['/entries', '/key', '/key/passphrase', '/passkeys', '/session/others', '/account'].includes(pathname)) throw new Refused(404, 'Not found')
  const account = token && await findSession(pool, token)
  if (!account) throw new Refused(401, 'Sign in first')
  if (isPlans) return answerPlans(planner, account, request, url)
  if (pathname === '/session/others') {
    if (request.method !== 'DELETE') throw new Refused(405, 'Only DELETE')
    await endOtherSessions(pool, account, token)
    return {}
  }
  if (pathname === '/account') {
    if (request.method !== 'DELETE') throw new Refused(405, 'Only DELETE')
    await deleteAccount(pool, account)
    planner?.forget(account)
    response.setHeader('set-cookie', sessionCookie(null))
    return {}
  }
  if (pathname === '/passkeys') {
    if (request.method === 'GET') return { passkeys: await listPasskeys(pool, account) }
    if (request.method === 'POST') {
      const body = await readBody(request, passkeyLimits.body)
      const lock = fieldOf(body, 'lock')
      await addPasskey(pool, account, fieldOf(body, 'passkey'), lock === null ? null : parseRecoveryLock(lock), site, challenges)
      return {}
    }
    if (request.method !== 'DELETE') throw new Refused(405, 'Only GET, POST and DELETE')
    await removePasskey(pool, account, searchParams.get('id') ?? '')
    return {}
  }
  if (pathname === '/key') {
    if (request.method === 'POST') {
      await addRecoveryLock(pool, account, parseRecoveryLock(await readBody(request, signInLimits.body)))
      return {}
    }
    if (request.method !== 'GET') throw new Refused(405, 'Only GET and POST')
    const [lock, passphrase] = await Promise.all([findRecoveryLock(pool, account), findPassphraseLock(pool, account)])
    return { account, lock: writeLock(lock), passphrase: writePassphraseLock(passphrase) }
  }
  if (pathname === '/key/passphrase') {
    if (request.method === 'POST') {
      await keepPassphraseLock(pool, account, parsePassphraseLock(await readBody(request, signInLimits.body)))
      return {}
    }
    if (request.method !== 'DELETE') throw new Refused(405, 'Only POST and DELETE')
    await removePassphraseLock(pool, account)
    return {}
  }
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
 * The sync server: `POST /sign-in` emails a link and a code, `POST /session` signs a device in with one, `POST /entries` stores an account's new entries, `GET /entries?after=<place>` lists the ones after
 * a place, `POST /key` and `GET /key` keep and give the account's locked data key, `/key/passphrase` keeps it locked with a passphrase too, `/passkeys` keeps its passkeys, `DELETE /session` signs the device out, `DELETE /session/others` the account's other ones, `/plans` makes a plan, and `DELETE /account` deletes the account. Not listening yet (startServer).
 */
export const createSyncServer = (options: SyncOptions): Server => {
  const counts: Counts = { asked: rateLimit(signInLimits.asked, 15), tried: rateLimit(signInLimits.tried, 15), challenged: rateLimit(passkeyLimits.asked, 15) }
  const challenges = createChallenges()
  const log = options.log ?? (line => { console.log(line) })
  const server = createServer((request, response) => {
    const [start, reference] = [performance.now(), makeReference()]
    const finish = (status: number, body: unknown, failure?: string): void => {
      send(response, status, body)
      log(logLine({ method: request.method, url: request.url, status, took: performance.now() - start, reference, failure }))
    }
    answer(request, response, options, counts, challenges).then(
      body => { finish(200, body) },
      (error: unknown) => {
        // The rest of a refused body isn't read, so this connection can't take another request
        if (!request.complete) response.setHeader('connection', 'close')
        if (error instanceof Refused) {
          finish(error.status, { error: error.message, ...error.until && { until: error.until.toISOString() } })
          return
        }
        // Only the code: a database error's text can hold the values that were sent
        const code = error instanceof Error && 'code' in error ? String(error.code) : 'unknown'
        // With the reference, someone can tell us which one it was
        finish(500, { error: 'Something went wrong', reference }, code)
      })
  })
  server.headersTimeout = 10_000
  server.requestTimeout = 30_000
  return server
}
