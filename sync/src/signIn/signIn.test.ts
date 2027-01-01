import { createHash } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { createSyncServer } from '../http/createSyncServer.ts'
import type { SyncOptions } from '../http/createSyncServer.ts'
import { limits as passkeyLimits } from '../passkeys/limits.ts'
import { hashToken } from '../sessions/hashToken.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { limits } from './limits.ts'
import { signInMail } from './signInMail.ts'
import type { Mail } from './types.ts'

let database: TestDatabase
let mails: Mail[] = []
const stops: Array<() => void> = []

/** A server with its own counts. */
const start = async (options: Partial<SyncOptions> = {}): Promise<string> => {
  const server = createSyncServer({
    log: () => undefined, pool: database.pool, app: 'https://app.example', sendMail: mail => { mails.push(mail); return Promise.resolve() }, ...options
  })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  stops.push(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
}

beforeAll(async () => { database = await testDatabase() })
beforeEach(async () => {
  mails = []
  await database.owner.query('delete from sign_in_links')
})
afterAll(async () => {
  stops.forEach(stop => { stop() })
  await database.close()
})

const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) })
const ask = (at: string, email: string) => post(`${at}/sign-in`, { email })
const tokenIn = (mail: Mail | undefined): string => /https:\/\/app\.example\/#sign-in=([\w-]{43})\n/.exec(mail?.text ?? '')?.[1] ?? ''
const codeIn = (mail: Mail | undefined): string => /\n([B-Z2-9]{4}-[B-Z2-9]{4})\n/.exec(mail?.text ?? '')?.[1] ?? ''
/** Ask for a code, and get what the device and the person have. */
const askForCode = async (at: string, email: string) => {
  const { request } = await (await ask(at, email)).json() as { request: string }
  return { request, code: codeIn(mails.at(-1)) }
}
const cookieOf = (response: Response): string => response.headers.get('set-cookie')?.split(';')[0] ?? ''
const accounts = async (email: string) => (await database.owner.query<{ id: string }>('select id from accounts where email = $1', [email])).rows

describe('signing in by email', () => {
  test('the first link makes the account, the next one finds it, and the session works', async () => {
    const at = await start()
    const asked = await ask(at, 'New@Example.com')
    expect([asked.status, await asked.json()]).toEqual([200, { request: expect.stringMatching(/^[\w-]{43}$/) as string }])
    expect(mails).toMatchObject([{ to: 'new@example.com', subject: 'Sign in to Relevo Fit' }])
    // Asking alone makes nothing
    expect(await accounts('new@example.com')).toEqual([])

    const signedIn = await post(`${at}/session`, { token: tokenIn(mails[0]) })
    expect([signedIn.status, await signedIn.json()]).toEqual([200, { email: 'new@example.com' }])
    expect(signedIn.headers.get('set-cookie')).toMatch(/^__Host-session=[\w-]{43}; .*Secure; HttpOnly; SameSite=Strict$/)
    expect((await fetch(`${at}/entries`, { headers: { cookie: cookieOf(signedIn) } })).status).toBe(200)

    const before = await accounts('new@example.com')
    const again = await ask(at, 'new@example.com')
    // With an account, the answer and the email are the same
    expect([again.status, Object.keys(await again.json() as object)]).toEqual([200, ['request']])
    const plain = (mail: Mail | undefined) => mail?.text.replace(tokenIn(mail), '').replace(codeIn(mail), '')
    expect(plain(mails[1])).toBe(plain(mails[0]))
    expect((await post(`${at}/session`, { token: tokenIn(mails[1]) })).status).toBe(200)
    expect(await accounts('new@example.com')).toEqual(before)
    expect(before).toHaveLength(1)
  })

  test('the app can ask who is signed in, and gets only its own answer', async () => {
    const at = await start()
    const who = async (cookie = '') => {
      const response = await fetch(`${at}/session`, { headers: { cookie } })
      const body: unknown = await response.json()
      return [response.status, body, response.headers.get('cache-control')]
    }
    await ask(at, 'me@example.com')
    await ask(at, 'you@example.com')
    const [me, you] = [cookieOf(await post(`${at}/session`, { token: tokenIn(mails[0]) })), cookieOf(await post(`${at}/session`, { token: tokenIn(mails[1]) }))]
    expect([await who(me), await who(you)]).toEqual([[200, { email: 'me@example.com' }, 'no-store'], [200, { email: 'you@example.com' }, 'no-store']])
    await fetch(`${at}/session`, { method: 'DELETE', headers: { cookie: me } })
    for (const cookie of [me, '', `__Host-session=${'x'.repeat(43)}`]) expect(await who(cookie)).toEqual([200, { email: null }, 'no-store'])
  })

  test('a link works once, also when it is used twice at the same moment, and ends the others of that address', async () => {
    const at = await start()
    for (const email of ['once@example.com', 'once@example.com', 'other@example.com']) await ask(at, email)
    const [first, second, other] = mails.map(tokenIn)
    const statuses = (await Promise.all([1, 2, 3, 4].map(() => post(`${at}/session`, { token: first })))).map(({ status }) => status)
    expect(statuses.sort()).toEqual([200, 401, 401, 401])
    expect((await post(`${at}/session`, { token: second })).status).toBe(401)
    expect((await post(`${at}/session`, { token: other })).status).toBe(200)
  })

  test('on a shared computer the cookie goes when the browser closes, only when that is asked for', async () => {
    const at = await start()
    for (const [isShared, isShort] of [[true, true], ['yes', false], [undefined, false]] as const) {
      const response = await post(`${at}/session`, { ...await askForCode(at, 'library@example.com'), isShared })
      expect(response.status).toBe(200)
      expect(response.headers.get('set-cookie')?.includes('Max-Age')).toBe(!isShort)
      const found = await fetch(`${at}/session`, { headers: { cookie: cookieOf(response) } })
      expect(await found.json()).toEqual({ email: 'library@example.com' })
    }
    const { rows } = await database.owner.query(
      "select is_shared from sessions join accounts on accounts.id = account where email = 'library@example.com' order by sessions.created_at")
    expect(rows).toEqual([{ is_shared: true }, { is_shared: false }, { is_shared: false }])
  })

  test('a link that is too old, made up or missing gives no session', async () => {
    const at = await start()
    await ask(at, 'late@example.com')
    const token = tokenIn(mails[0])
    const age = (minutes: number) => database.owner.query(
      "update sign_in_links set created_at = now() - make_interval(mins => $2) where token_hash = decode($1, 'hex')", [hashToken(token), minutes])
    await age(limits.minutes + 1)
    for (const body of [{ token }, { token: 'x'.repeat(43) }, { token: 5 }, {}, null]) {
      const response = await post(`${at}/session`, body)
      expect([response.status, response.headers.get('set-cookie')]).toEqual([401, null])
    }
    expect(await accounts('late@example.com')).toEqual([])
    await age(limits.minutes - 1)
    expect((await post(`${at}/session`, { token })).status).toBe(200)
  })

  test('the code signs in too, however it is typed, once, and ends the link', async () => {
    const at = await start()
    const { request, code } = await askForCode(at, 'code@example.com')
    const typed = ` ${code.toLowerCase().replace('-', ' ')} `
    const signedIn = await post(`${at}/session`, { request, code: typed })
    expect([signedIn.status, await signedIn.json()]).toEqual([200, { email: 'code@example.com' }])
    expect((await fetch(`${at}/entries`, { headers: { cookie: cookieOf(signedIn) } })).status).toBe(200)
    expect((await post(`${at}/session`, { request, code })).status).toBe(401)
    expect((await post(`${at}/session`, { token: tokenIn(mails[0]) })).status).toBe(401)
  })

  test('a code only works with its own request, and not when it is too old', async () => {
    const at = await start()
    const [ann, bo] = [await askForCode(at, 'ann@example.com'), await askForCode(at, 'bo@example.com')]
    for (const body of [{ request: ann.request, code: bo.code }, { request: 'x'.repeat(43), code: ann.code }, { code: ann.code }, { request: ann.request }]) {
      expect((await post(`${at}/session`, body)).status).toBe(401)
    }
    await database.owner.query('update sign_in_links set created_at = now() - make_interval(mins => $1)', [limits.minutes + 1])
    expect((await post(`${at}/session`, ann)).status).toBe(401)
  })

  test('a code stops after some wrong tries, also at the same moment, but its link and other codes still work', async () => {
    const at = await start()
    const [one, two] = [await askForCode(at, 'try@example.com'), await askForCode(at, 'try@example.com')]
    const wrong = (request: string) => post(`${at}/session`, { request, code: 'BBBB-BBBB' })
    await Promise.all(Array.from({ length: limits.perCode }, () => wrong(one.request)))
    for (let turn = 1; turn < limits.perCode; turn++) await wrong(two.request)
    expect((await post(`${at}/session`, one)).status).toBe(401)
    expect((await post(`${at}/session`, two)).status).toBe(200)
    await askForCode(at, 'link@example.com').then(({ request }) => Promise.all(Array.from({ length: limits.perCode }, () => wrong(request))))
    expect((await post(`${at}/session`, { token: tokenIn(mails.at(-1)) })).status).toBe(200)
  })

  test('signing in on a device that was signed in ends its old session', async () => {
    const at = await start()
    await ask(at, 'one@example.com')
    const old = cookieOf(await post(`${at}/session`, { token: tokenIn(mails[0]) }))
    await ask(at, 'two@example.com')
    await post(`${at}/session`, { token: tokenIn(mails[1]) }, { cookie: old })
    expect((await fetch(`${at}/entries`, { headers: { cookie: old } })).status).toBe(401)
  })

  test('the database keeps no token, and forgets the address after an hour', async () => {
    const at = await start()
    const { request, code } = await askForCode(at, 'gone@example.com')
    const rows = async () => (await database.owner.query<{ row: string }>('select sign_in_links::text as row from sign_in_links')).rows.map(({ row }) => row).join()
    const token = tokenIn(mails[0])
    expect(await rows()).toContain('gone@example.com')
    const bare = createHash('sha256').update(code.replace('-', '')).digest('hex')
    // Not even the code's own hash: that could be guessed
    for (const form of [bare, code, code.replace('-', ''), request, token, Buffer.from(token).toString('hex'), Buffer.from(token, 'base64url').toString('hex')]) expect(await rows()).not.toContain(form)
    await database.owner.query("update sign_in_links set created_at = now() - interval '61 minutes'")
    await ask(at, 'next@example.com')
    expect(await rows()).not.toContain('gone@example.com')
  })

  test('one address gets so many an hour, also all at once and after using one, and others still get theirs', async () => {
    const at = await start()
    await ask(at, 'full@example.com')
    await post(`${at}/session`, { token: tokenIn(mails[0]) })
    const statuses = (await Promise.all(Array.from({ length: limits.perEmail + 2 }, () => ask(at, 'full@example.com')))).map(({ status }) => status)
    expect(statuses.filter(status => status === 200)).toHaveLength(limits.perEmail - 1)
    expect(statuses.filter(status => status === 429)).toHaveLength(3)
    expect(mails).toHaveLength(limits.perEmail)
    expect((await ask(at, 'free@example.com')).status).toBe(200)
  })

  test('two requests at once cannot both be the last one allowed: the second waits for the first', async () => {
    const add = "select add_sign_in_link(sha256($1), sha256($1), sha256($1), 'race@example.com', 1, 100) as is_added"
    const [first, second] = [await database.pool.connect(), await database.pool.connect()]
    try {
      await first.query('begin')
      const added = [(await first.query<{ is_added: boolean }>(add, ['a'])).rows]
      const waiting = second.query<{ is_added: boolean }>(add, ['b'])
      // Long enough for the second to have counted, if nothing held it back
      await new Promise(resolve => { setTimeout(resolve, 200) })
      await first.query('commit')
      added.push((await waiting).rows)
      expect(added).toEqual([[{ is_added: true }], [{ is_added: false }]])
    } finally {
      first.release()
      second.release()
    }
  })

  test('everyone together gets so many an hour', async () => {
    const at = await start()
    await database.owner.query("insert into sign_in_links (token_hash, request_hash, code_hash, email) select hash, hash, hash, n || '@example.com' from generate_series(2, $1) as n, sha256(n::text::bytea) as hash", [limits.inAll])
    expect((await ask(at, 'last@example.com')).status).toBe(200)
    expect((await ask(at, 'late@example.com')).status).toBe(429)
  })

  test('one network can ask, and try links, only so often, and another still can', async () => {
    const at = await start({ isBehindProxy: true })
    const from = (network: string) => ({ 'x-forwarded-for': `198.51.100.1, ${network}` })
    // A wrong address counts too, and sends nothing
    for (let turn = 0; turn < limits.asked; turn++) expect((await post(`${at}/sign-in`, { email: 'no' }, from('203.0.113.7'))).status).toBe(400)
    expect((await post(`${at}/sign-in`, { email: 'ann@example.com' }, from('203.0.113.7'))).status).toBe(429)
    expect((await post(`${at}/sign-in`, { email: 'ann@example.com' }, from('203.0.113.8'))).status).toBe(200)
    for (let turn = 0; turn < limits.tried; turn++) await post(`${at}/session`, { token: 'x' }, from('203.0.113.7'))
    const token = tokenIn(mails[0])
    expect((await post(`${at}/session`, { token }, from('203.0.113.7'))).status).toBe(429)
    expect((await post(`${at}/session`, { token }, from('203.0.113.8'))).status).toBe(200)
  })

  test('another site cannot start either one: they only take JSON, and a small body', async () => {
    const at = await start()
    for (const [path, most] of [['/sign-in', limits.body], ['/session', passkeyLimits.body]] as const) {
      expect((await post(`${at}${path}`, { email: 'ann@example.com' }, { 'content-type': 'text/plain' })).status).toBe(415)
      expect((await post(`${at}${path}`, { email: 'x'.repeat(most) })).status).toBe(413)
      expect((await fetch(`${at}${path}`, { method: 'PUT' })).status).toBe(405)
    }
    expect(mails).toEqual([])
  })

  test('an email that could not be sent is reported by its code only', async () => {
    const log = vi.fn()
    const failure = Object.assign(new Error('no mailbox ann@example.com'), { code: 'EMAIL_DOWN' })
    const at = await start({ log, sendMail: () => Promise.reject(failure) })
    const response = await ask(at, 'ann@example.com')
    expect([response.status, await response.json()]).toEqual([500, { error: 'Something went wrong', reference: expect.any(String) as string }])
    expect(log.mock.calls).toEqual([[expect.stringMatching(/^POST \/sign-in 500 \d+ms [\w-]{7} EMAIL_DOWN$/)]])
  })
})

test('the page in the email says the same as its text, and loads nothing', () => {
  const { text, html } = signInMail('ann@example.com', 'https://app.example', 'a'.repeat(43), 'KTRW4M7P')
  const link = `https://app.example/#sign-in=${'a'.repeat(43)}`
  const words = (from: string) => from.replace(/<head>[\s\S]*<\/head>|<[^>]*>/g, ' ').replace(/\s+/g, ' ').replace(/ ([.,])/g, '$1').trim()
  expect(html).toContain(`<a href="${link}">`)
  expect(words(html)).toBe(words(text).replace('open this link, if you use it in a browser: ' + link, 'open this link, if you use it in a browser.'))
  expect(html).not.toMatch(/<(img|script|link)|url\(/)
})
