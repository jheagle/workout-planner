import { randomBytes, randomUUID } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import type { Pool } from 'pg'
import type { UUID } from '../../../core/src/records/types.ts'
import { limits } from '../entries/limits.ts'
import type { Entry } from '../entries/types.ts'
import { makeEntries } from '../test/makeEntries.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { createSession } from '../sessions/createSession.ts'
import { createSyncServer } from './createSyncServer.ts'

let database: TestDatabase
let address: string
let ann: UUID
let bo: UUID
const cookies: Record<string, string> = {}
const stops: Array<() => void> = []

const start = async (pool: Pool, log: (line: string) => void = () => undefined): Promise<string> => {
  const server = createSyncServer({ pool, app: 'https://app.example', sendMail: () => Promise.resolve(), log })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  stops.push(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
}

/** Sign in on one more device. The answer is its Cookie header. */
const signIn = async (account: UUID): Promise<string> => `__Host-session=${await createSession(database.pool, account)}`

beforeAll(async () => {
  database = await testDatabase()
  ;[ann, bo] = [await database.addAccount(), await database.addAccount()]
  for (const [name, account] of Object.entries({ ann, bo })) cookies[name] = await signIn(account)
  address = await start(database.pool)
})
afterAll(async () => {
  stops.forEach(stop => { stop() })
  await database.close()
})

const wire = (entries: Entry[]) =>
  entries.map(entry => ({ ...entry, iv: entry.iv.toString('base64'), data: entry.data.toString('base64') }))

const post = (body: unknown, who = 'ann', type = 'application/json', at = address) => fetch(`${at}/entries`, {
  method: 'POST', headers: { 'content-type': type, cookie: cookies[who] ?? '' }, body: typeof body === 'string' ? body : JSON.stringify(body)
})
const get = (path: string, who = 'ann') => fetch(`${address}${path}`, { headers: { cookie: cookies[who] ?? '' } })

describe('the sync server', () => {
  test('one device sends entries and another gets them, but nobody else does', async () => {
    const sent = wire(makeEntries(randomUUID(), 1, 3))
    const posted = await post({ entries: sent })
    expect([posted.status, await posted.json()]).toEqual([200, { last: 3 }])
    const listed = await get('/entries?after=1&limit=1')
    expect(await listed.json()).toEqual({ entries: [{ ...sent[1], place: 2 }], more: true })
    expect(listed.headers.get('cache-control')).toBe('no-store')
    expect(await (await get('/entries', 'bo')).json()).toEqual({ entries: [], more: false })
  })

  test("an account named in the request changes nothing: only the sign-in counts", async () => {
    const response = await post({ account: ann, entries: wire(makeEntries(randomUUID(), 1, 1)).map(entry => ({ ...entry, account: ann })) }, 'bo')
    expect(await response.json()).toEqual({ last: 1 })
    expect((await (await get(`/entries?account=${ann}`, 'bo')).json() as { entries: unknown[] }).entries).toHaveLength(1)
  })

  test('nobody signed in gets 401, before anything is read', async () => {
    expect((await get('/entries', 'nobody')).status).toBe(401)
    expect((await post('not json', 'nobody')).status).toBe(401)
  })

  test.each([
    ['nothing', {}], ['no entries', { entries: [] }], ['null', null], ['a list', []], ['an entry that is null', { entries: [null] }],
    ['a device that is no id', { device: 'x' }], ['a device in capitals', { device: randomUUID().toUpperCase() }],
    ['number 0', { number: 0 }], ['half a number', { number: 1.5 }], ['a number as text', { number: '1' }], ['a huge number', { number: 2 ** 31 }],
    ['a short iv', { iv: randomBytes(11).toString('base64') }], ['no data', { data: undefined }],
    ['data shorter than anything sealed', { data: randomBytes(16).toString('base64') }], ['data that is not base64', { data: `${randomBytes(30).toString('base64')}!` }]
  ])('%s is refused with 400', async (_, wrong) => {
    const isEntry = typeof wrong === 'object' && wrong !== null && !Array.isArray(wrong) && !('entries' in wrong) && Object.keys(wrong).length > 0
    const [entry] = wire(makeEntries(randomUUID(), 1, 1))
    expect((await post(isEntry ? { entries: [{ ...entry, ...wrong }] } : wrong)).status).toBe(400)
  })

  test('too much is refused with 413: one entry, too many of them, or the whole body', async () => {
    const device = randomUUID()
    expect((await post({ entries: wire(makeEntries(device, 1, 1, limits.entry + 1)) })).status).toBe(413)
    expect((await post({ entries: wire(makeEntries(device, 1, limits.entries + 1, 20)) })).status).toBe(413)
    expect((await post(`"${'x'.repeat(limits.body)}"`)).status).toBe(413)
  })

  test("text that isn't JSON, or isn't sent as JSON, is refused", async () => {
    expect((await post('{')).status).toBe(400)
    expect((await post({ entries: wire(makeEntries(randomUUID(), 1, 1)) }, 'ann', 'text/plain')).status).toBe(415)
  })

  test.each(['?after=-1', '?after=x', '?after=', '?after=1.5', '?limit=0', '?after=99999999999999999999'])('/entries%s is refused', async query => {
    expect((await get(`/entries${query}`)).status).toBe(400)
  })

  test('other addresses and methods', async () => {
    expect((await get('/')).status).toBe(404)
    expect((await fetch(`${address}/entries`, { method: 'DELETE', headers: { cookie: cookies.ann ?? '' } })).status).toBe(405)
  })

  test('signing out ends that session only, and takes the cookie away', async () => {
    cookies.phone = await signIn(ann)
    const response = await fetch(`${address}/session`, { method: 'DELETE', headers: { cookie: cookies.phone } })
    expect([response.status, response.headers.get('set-cookie')]).toEqual([200, expect.stringMatching(/^__Host-session=; .*Max-Age=0;/)])
    expect((await get('/entries', 'phone')).status).toBe(401)
    expect((await get('/entries', 'ann')).status).toBe(200)
    expect((await fetch(`${address}/session`, { method: 'DELETE' })).status).toBe(200)
    expect((await fetch(`${address}/session`, { method: 'PUT' })).status).toBe(405)
  })

  test('a lost phone is signed out from another device, which stays signed in', async () => {
    const dee = await database.addAccount()
    ;[cookies.dee, cookies.lost] = [await signIn(dee), await signIn(dee)]
    const ask = (method: string, who: string) => fetch(`${address}/session/others`, { method, headers: { cookie: cookies[who] ?? '' } })
    expect([(await ask('DELETE', 'nobody')).status, (await ask('GET', 'dee')).status, (await get('/entries', 'lost')).status]).toEqual([401, 405, 200])
    const response = await ask('DELETE', 'dee')
    expect([response.status, await response.json(), response.headers.get('set-cookie')]).toEqual([200, {}, null])
    expect([(await get('/entries', 'lost')).status, (await get('/entries', 'dee')).status, (await get('/entries', 'ann')).status]).toEqual([401, 200, 200])
  })

  test('deleting the account takes its entries and signs all its devices out, and nobody else', async () => {
    const eve = await database.addAccount()
    ;[cookies.eve, cookies.evesPhone] = [await signIn(eve), await signIn(eve)]
    await post({ entries: wire(makeEntries(randomUUID(), 1, 2)) }, 'eve')
    const ask = (method: string, who: string) => fetch(`${address}/account`, { method, headers: { cookie: cookies[who] ?? '' } })
    expect((await ask('GET', 'eve')).status).toBe(405)
    expect((await ask('DELETE', 'nobody')).status).toBe(401)
    expect((await get('/entries', 'evesPhone')).status).toBe(200)
    const response = await ask('DELETE', 'eve')
    expect([response.status, response.headers.get('set-cookie')]).toEqual([200, expect.stringMatching(/^__Host-session=; .*Max-Age=0;/)])
    expect([(await get('/entries', 'eve')).status, (await get('/entries', 'evesPhone')).status, (await get('/entries', 'ann')).status]).toEqual([401, 401, 200])
    expect((await database.owner.query('select 1 from entries where account = $1', [eve])).rowCount).toBe(0)
  })

  test('a database failure tells the sender only a reference, which is in the log with its code', async () => {
    const lines: string[] = []
    const secret = 'the values that were sent'
    const broken = { connect: () => Promise.reject(Object.assign(new Error(secret), { code: '08006' })) } as unknown as Pool
    const response = await post({ entries: wire(makeEntries(randomUUID(), 1, 1)) }, 'ann', 'application/json', await start(broken, line => { lines.push(line) }))
    expect(response.status).toBe(500)
    const body = await response.json() as { reference: string }
    expect(body).toEqual({ error: 'Something went wrong', reference: expect.stringMatching(/^[B-Z2-9]{3}-[B-Z2-9]{3}$/) as string })
    expect(lines).toEqual([expect.stringMatching(new RegExp(`^POST /entries 500 \\d+ms ${body.reference} 08006$`)) as string])
  })

  test('the log has a line for each request, without who it is from or what was sent', async () => {
    const lines: string[] = []
    const at = await start(database.pool, line => { lines.push(line) })
    await fetch(`${at}/entries?after=0`, { headers: { cookie: cookies.ann ?? '' } })
    await fetch(`${at}/entries?after=0`)
    await fetch(`${at}/bo@example.com`)
    expect(lines.map(line => line.replace(/ \d+ms [\w-]+$/, ''))).toEqual(['GET /entries 200', 'GET /entries 401', 'GET other 404'])
  })
})
