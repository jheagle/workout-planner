import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { createSyncServer } from '../http/createSyncServer.ts'
import { createSession } from '../sessions/createSession.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'
import { addRecoveryLock } from './addRecoveryLock.ts'

let database: TestDatabase
let address: string
let stop: () => void
let ann: UUID
let bo: UUID
let cookies: Record<string, string>

beforeAll(async () => {
  database = await testDatabase()
  const server = createSyncServer({ pool: database.pool, app: 'https://app.example', sendMail: () => Promise.resolve(), log: () => undefined })
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve) })
  address = `http://127.0.0.1:${String((server.address() as AddressInfo).port)}/key`
  stop = () => { server.close(); server.closeAllConnections() }
})
beforeEach(async () => {
  ;[ann, bo] = [await database.addAccount(), await database.addAccount()]
  cookies = {}
  for (const [who, account] of [['ann', ann], ['bo', bo]] as const) {
    cookies[who] = `__Host-session=${await createSession(database.pool, account)}`
    await addRecoveryLock(database.pool, account, { iv: randomBytes(12), data: randomBytes(48) })
  }
})
afterAll(async () => {
  stop()
  await database.close()
})

const bytes = (length: number): string => randomBytes(length).toString('base64')
const makeLock = () => ({ salt: bytes(16), memory: 19456, passes: 2, iv: bytes(12), data: bytes(48) })
const ask = async (who: string, method: string, body?: unknown): Promise<[number, unknown]> => {
  const response = await fetch(`${address}/passphrase`, { method, headers: { 'content-type': 'application/json', cookie: cookies[who] ?? '' }, ...(body !== undefined && { body: JSON.stringify(body) }) })
  return [response.status, await response.json()]
}
const kept = async (who: string): Promise<unknown> => {
  const found = await (await fetch(address, { headers: { cookie: cookies[who] ?? '' } })).json() as { lock: unknown, passphrase: unknown }
  expect(found.lock).not.toBeNull()
  return found.passphrase
}

test('it is kept for one account, a new one takes its place, and it can go. The recovery lock stays', async () => {
  const [first, second, other] = [makeLock(), { ...makeLock(), memory: 65536, passes: 3 }, makeLock()]
  expect(await kept('ann')).toBeNull()
  expect(await ask('ann', 'POST', first)).toEqual([200, {}])
  await ask('bo', 'POST', other)
  expect(await kept('ann')).toEqual(first)
  expect(await ask('ann', 'POST', second)).toEqual([200, {}])
  expect(await kept('ann')).toEqual(second)
  for (let times = 0; times < 2; times++) expect(await ask('ann', 'DELETE')).toEqual([200, {}])
  expect(await kept('ann')).toBeNull()
  expect(await kept('bo')).toEqual(other)
})

test('without a recovery key it is refused: a forgotten passphrase would lose everything', async () => {
  cookies.new = `__Host-session=${await createSession(database.pool, await database.addAccount())}`
  expect(await ask('new', 'POST', makeLock())).toEqual([409, { error: 'Make a recovery key first' }])
})

test('nobody signed in gets 401, and other methods 405', async () => {
  for (const method of ['POST', 'DELETE']) expect((await ask('nobody', method, makeLock()))[0]).toBe(401)
  for (const method of ['GET', 'PUT']) expect((await ask('ann', method))[0]).toBe(405)
})

test.each([
  ['null', null], ['no salt', { ...makeLock(), salt: undefined }], ['a short salt', { ...makeLock(), salt: bytes(15) }],
  ['an open key', { ...makeLock(), data: bytes(32) }], ['a cheap stretch', { ...makeLock(), memory: 19455 }],
  ['one pass', { ...makeLock(), passes: 1 }], ['more than a phone can do', { ...makeLock(), memory: 262_145 }],
  ['endless passes', { ...makeLock(), passes: 11 }], ['a cost as text', { ...makeLock(), memory: '19456' }], ['half a pass', { ...makeLock(), passes: 2.5 }]
])('%s is refused with 400', async (_, wrong) => {
  expect((await ask('ann', 'POST', wrong))[0]).toBe(400)
  expect(await kept('ann')).toBeNull()
})

test('the database keeps accounts apart on its own', async () => {
  await ask('ann', 'POST', makeLock())
  await ask('bo', 'POST', makeLock())
  const asAnn = (query: string) => asAccount(database.pool, ann, client => client.query(query))
  expect((await asAnn('select account from passphrase_locks')).rows).toEqual([{ account: ann }])
  expect((await asAnn('delete from passphrase_locks')).rowCount).toBe(1)
  expect(await kept('bo')).not.toBeNull()
  await expect(asAnn(`update passphrase_locks set account = '${ann}' where account = '${bo}'`)).resolves.toMatchObject({ rowCount: 0 })
})
