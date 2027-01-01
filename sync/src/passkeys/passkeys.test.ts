import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { createSyncServer } from '../http/createSyncServer.ts'
import { createSession } from '../sessions/createSession.ts'
import { softPasskey } from '../test/softPasskey.ts'
import type { Wrong } from '../test/softPasskey.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { createChallenges } from './createChallenges.ts'
import { limits } from './limits.ts'

let database: TestDatabase
let address: string
const stops: Array<() => void> = []
let ann: UUID
let bo: UUID
let cookies: Record<string, string>

/** A server with its own counts and challenges. */
const start = async (): Promise<string> => {
  const server = createSyncServer({ pool: database.pool, app: 'https://app.example', sendMail: () => Promise.resolve(), log: () => undefined })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  stops.push(() => { server.close(); server.closeAllConnections() })
  return `http://127.0.0.1:${String((server.address() as AddressInfo).port)}`
}
beforeAll(async () => { database = await testDatabase() })
beforeEach(async () => {
  address = await start()
  ;[ann, bo] = [await database.addAccount(), await database.addAccount()]
  cookies = {}
  for (const [who, account] of [['ann', ann], ['bo', bo]] as const) cookies[who] = `__Host-session=${await createSession(database.pool, account)}`
})
afterAll(async () => {
  stops.forEach(stop => { stop() })
  await database.close()
})

const send = (path: string, method: string, who = 'nobody', body?: unknown) => fetch(`${address}${path}`, {
  method, headers: { 'content-type': 'application/json', cookie: cookies[who] ?? '' }, ...body !== undefined && { body: JSON.stringify(body) }
})
const ask = async (...args: Parameters<typeof send>): Promise<[number, unknown]> => {
  const response = await send(...args)
  return [response.status, await response.json()]
}
const challenge = async (): Promise<string> => (await (await send('/passkeys/challenge', 'POST')).json() as { challenge: string }).challenge
const makeLock = () => ({ iv: randomBytes(12).toString('base64'), data: randomBytes(48).toString('base64') })
const add = async (who: string, passkey = softPasskey(), lock: unknown = null, wrong?: Wrong) =>
  ask('/passkeys', 'POST', who, { passkey: passkey.make(await challenge(), wrong), lock })
const list = async (who: string) => (await (await send('/passkeys', 'GET', who)).json() as { passkeys: Array<Record<string, unknown>> }).passkeys
const failed = [401, { error: "This passkey didn't work. Try again, or sign in with your email address" }]

describe('adding a passkey and signing in with it', () => {
  test('it signs in without a session, and gives the locked key', async () => {
    const [passkey, lock] = [softPasskey(), makeLock()]
    expect(await add('ann', passkey, lock)).toEqual([200, {}])
    const response = await send('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge()) })
    expect([response.status, await response.json()]).toEqual([200, { email: `${ann}@example.com`, account: ann, lock }])
    cookies.phone = response.headers.get('set-cookie')?.split(';')[0] ?? ''
    expect(await ask('/session', 'GET', 'phone')).toEqual([200, { email: `${ann}@example.com` }])

    const shared = await send('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge()), isShared: true })
    expect([response, shared].map(({ headers }) => headers.get('set-cookie')?.includes('Max-Age'))).toEqual([true, false])
  })

  test("one that can't unlock only signs in", async () => {
    const passkey = softPasskey()
    await add('ann', passkey)
    expect(await ask('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge()) })).toMatchObject([200, { account: ann, lock: null }])
  })

  test("a device that was signed in as someone else isn't any more", async () => {
    const passkey = softPasskey()
    await add('ann', passkey)
    await send('/session', 'POST', 'bo', { passkey: passkey.use(await challenge()) })
    expect(await ask('/session', 'GET', 'bo')).toEqual([200, { email: null }])
  })

  test('the list shows only your own, and when each was used', async () => {
    const [first, second] = [softPasskey(), softPasskey()]
    await add('ann', first, makeLock())
    await add('ann', second)
    await add('bo')
    await send('/session', 'POST', 'nobody', { passkey: second.use(await challenge()) })
    const time = expect.stringMatching(/^\d{4}-.*Z$/) as string
    expect(await list('ann')).toEqual([
      { id: first.id, canUnlock: true, createdAt: time, lastUsed: null }, { id: second.id, canUnlock: false, createdAt: time, lastUsed: time }])
  })

  test("a removed one doesn't work, and nobody can remove another's", async () => {
    const passkey = softPasskey()
    await add('ann', passkey)
    await send(`/passkeys?id=${passkey.id}`, 'DELETE', 'bo')
    expect(await list('ann')).toHaveLength(1)
    expect(await ask(`/passkeys?id=${passkey.id}`, 'DELETE', 'ann')).toEqual([200, {}])
    expect(await list('ann')).toEqual([])
    expect(await ask('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge()) })).toEqual(failed)
  })
})

describe('what is refused', () => {
  const wrongs: Array<[string, Wrong]> = [
    ['another site', { origin: 'https://app.example.evil.example' }], ['another domain', { domain: 'evil.example' }],
    ['no fingerprint, face or PIN', { flags: 1 }], ['nobody there', { flags: 0 }]
  ]
  test.each(wrongs)('adding with %s', async (_, wrong) => {
    expect((await add('ann', softPasskey(), null, wrong))[0]).toBe(400)
    expect(await list('ann')).toEqual([])
  })
  test.each(wrongs)('signing in with %s', async (_, wrong) => {
    const passkey = softPasskey()
    await add('ann', passkey)
    const response = await send('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge(), wrong) })
    expect([response.status, response.headers.get('set-cookie')]).toEqual([401, null])
  })

  test('an answer sent twice, and a challenge that is not ours', async () => {
    const passkey = softPasskey()
    const made = { passkey: passkey.make(await challenge()), lock: null }
    expect((await ask('/passkeys', 'POST', 'ann', made))[0]).toBe(200)
    expect((await ask('/passkeys', 'POST', 'ann', made))[0]).toBe(400)
    const used = { passkey: passkey.use(await challenge()) }
    expect((await ask('/session', 'POST', 'nobody', used))[0]).toBe(200)
    expect(await ask('/session', 'POST', 'nobody', used)).toEqual(failed)
    expect(await ask('/session', 'POST', 'nobody', { passkey: passkey.use(randomBytes(32).toString('base64url')) })).toEqual(failed)
  })

  test("another passkey's signature under a known id, and one we don't have", async () => {
    const passkey = softPasskey()
    await add('ann', passkey)
    const copy = softPasskey(Buffer.from(passkey.id, 'base64url'))
    expect(await ask('/session', 'POST', 'nobody', { passkey: copy.use(await challenge()) })).toEqual(failed)
    expect(await ask('/session', 'POST', 'nobody', { passkey: softPasskey().use(await challenge()) })).toEqual(failed)
  })

  test("what was signed for making one doesn't sign in", async () => {
    const passkey = softPasskey()
    await add('ann', passkey)
    const [made, used] = [passkey.make(await challenge()), passkey.use(await challenge())]
    expect(await ask('/session', 'POST', 'nobody', {
      passkey: { ...used, response: { ...used.response, clientDataJSON: made.response.clientDataJSON } }
    })).toEqual(failed)
  })

  test('a copy whose count is behind', async () => {
    const passkey = softPasskey()
    await add('ann', passkey, null, { counter: 1 })
    expect((await ask('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge(), { counter: 5 }) }))[0]).toBe(200)
    expect(await ask('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge(), { counter: 5 }) })).toEqual(failed)
  })

  test("an id that's taken, also by someone else: the first one stays", async () => {
    const passkey = softPasskey()
    await add('ann', passkey)
    expect((await add('bo', softPasskey(Buffer.from(passkey.id, 'base64url'))))[0]).toBe(409)
    expect(await ask('/session', 'POST', 'nobody', { passkey: passkey.use(await challenge()) })).toMatchObject([200, { account: ann }])
  })

  test.each([['nothing', {}], ['null', null], ['text', 'x'], ['a list', []], ['no answer', { id: 'AAAA' }], ['an id that is no text', { id: 5, response: {} }]])(
    '%s for a passkey', async (_, passkey) => {
      expect((await ask('/passkeys', 'POST', 'ann', { passkey, lock: null }))[0]).toBe(400)
      expect((await ask('/session', 'POST', 'nobody', { passkey }))[0]).toBe(401)
    })

  test.each([['none', undefined], ['an open key', { ...makeLock(), data: randomBytes(32).toString('base64') }]])('a lock that is %s', async (_, lock) => {
    expect((await ask('/passkeys', 'POST', 'ann', { passkey: softPasskey().make(await challenge()), lock }))[0]).toBe(400)
  })

  test('nobody signed in gets 401, other methods 405, and too much 413', async () => {
    expect((await add('nobody'))[0]).toBe(401)
    expect((await send('/passkeys', 'GET')).status).toBe(401)
    expect((await send('/passkeys?id=AAAA', 'DELETE')).status).toBe(401)
    expect((await send('/passkeys', 'PUT', 'ann')).status).toBe(405)
    expect((await send('/passkeys/challenge', 'GET')).status).toBe(405)
    expect((await send('/session', 'POST', 'nobody', { passkey: 'x'.repeat(limits.body) })).status).toBe(413)
  })

  test('more than an account can have, also all at once', async () => {
    await database.owner.query(
      "insert into passkeys (id, account, public_key, counter) select int4send(n) || $2::bytea, $1, '', 0 from generate_series(2, $3) as n",
      [ann, randomBytes(8), limits.perAccount])
    const answers = await Promise.all(Array.from({ length: 4 }, () => add('ann')))
    expect(answers.map(([status]) => status).sort()).toEqual([200, 409, 409, 409])
  })

  test('asking for challenges too often', async () => {
    for (let count = 0; count < limits.asked; count++) await challenge()
    expect((await send('/passkeys/challenge', 'POST')).status).toBe(429)
  })
})

test('a challenge works once, for a few minutes, and only so many wait', () => {
  let now = 0
  const challenges = createChallenges(() => now)
  const [first, second] = [challenges.give(), challenges.give()]
  expect([challenges.use(first), challenges.use(first)]).toEqual([true, false])
  now = limits.minutes * 60_000
  expect(challenges.use(second)).toBe(false)
  for (let count = 0; count < limits.waiting; count++) challenges.give()
  expect(() => challenges.give()).toThrow('Too many')
  now *= 2
  expect(challenges.use(challenges.give())).toBe(true)
})

test('the database keeps accounts apart on its own, and a passkey keeps its key', async () => {
  await add('ann')
  await add('bo')
  const found = await asAccount(database.pool, ann, client => client.query('select account from passkeys'))
  expect(found.rows).toEqual([{ account: ann }])
  await expect(asAccount(database.pool, bo, client => client.query(
    "insert into passkeys (id, account, public_key, counter) values ('x', $1, '', 0)", [ann]))).rejects.toThrow('row-level security')
  await expect(asAccount(database.pool, ann, client => client.query("update passkeys set public_key = ''"))).rejects.toThrow('permission denied')
})
