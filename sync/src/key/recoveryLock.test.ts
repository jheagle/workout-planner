import { randomBytes } from 'node:crypto'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import type { UUID } from '../../../core/src/records/types.ts'
import { asAccount } from '../database/asAccount.ts'
import { createSyncServer } from '../http/createSyncServer.ts'
import { createSession } from '../sessions/createSession.ts'
import { testDatabase } from '../test/testDatabase.ts'
import type { TestDatabase } from '../test/testDatabase.ts'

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
  for (const [who, account] of [['phone', ann], ['laptop', ann], ['bo', bo]] as const) {
    cookies[who] = `__Host-session=${await createSession(database.pool, account)}`
  }
})
afterAll(async () => {
  stop()
  await database.close()
})

const makeLock = (iv = 12, data = 48) => ({ iv: randomBytes(iv).toString('base64'), data: randomBytes(data).toString('base64') })
const ask = async (who: string, options: RequestInit = {}): Promise<[number, unknown]> => {
  const response = await fetch(address, { ...options, headers: { 'content-type': 'application/json', cookie: cookies[who] ?? '' } })
  return [response.status, await response.json()]
}
const keep = (who: string, lock: unknown) => ask(who, { method: 'POST', body: JSON.stringify(lock) })

test("one device keeps its locked key, and the account's other device gets it, but nobody else does", async () => {
  expect(await ask('laptop')).toEqual([200, { account: ann, lock: null, passphrase: null }])
  const lock = makeLock()
  expect(await keep('phone', lock)).toEqual([200, {}])
  expect(await ask('laptop')).toEqual([200, { account: ann, lock, passphrase: null }])
  expect(await ask('bo')).toEqual([200, { account: bo, lock: null, passphrase: null }])
})

test('the first one stays: the same again is fine, another is refused', async () => {
  const lock = makeLock()
  await keep('phone', lock)
  expect(await keep('phone', lock)).toEqual([200, {}])
  for (const other of [makeLock(), { ...lock, iv: makeLock().iv }]) {
    expect(await keep('laptop', other)).toEqual([409, { error: 'This account has a key already' }])
  }
  expect(await ask('phone')).toEqual([200, { account: ann, lock, passphrase: null }])
})

test('two devices at the same moment: one key is kept, and the other device is told', async () => {
  const locks = Array.from({ length: 6 }, () => makeLock())
  const answers = await Promise.all(locks.map((lock, index) => keep(index % 2 ? 'phone' : 'laptop', lock)))
  expect(answers.map(([status]) => status).sort()).toEqual([200, 409, 409, 409, 409, 409])
  expect(await ask('phone')).toEqual([200, { account: ann, lock: locks[answers.findIndex(([status]) => status === 200)], passphrase: null }])
})

test('an account named in the request changes nothing', async () => {
  await keep('bo', { ...makeLock(), account: ann })
  expect(await ask('phone')).toEqual([200, { account: ann, lock: null, passphrase: null }])
})

test('nobody signed in gets 401, and other methods 405', async () => {
  expect((await ask('nobody'))[0]).toBe(401)
  expect((await keep('nobody', makeLock()))[0]).toBe(401)
  expect((await ask('phone', { method: 'DELETE' }))[0]).toBe(405)
})

test.each([
  ['nothing', {}], ['null', null], ['a short iv', makeLock(11)], ['an open key', makeLock(12, 32)], ['a longer one', makeLock(12, 49)],
  ['what is not base64', { ...makeLock(), data: `${makeLock().data}!` }]
])('%s is refused with 400', async (_, wrong) => {
  expect((await keep('phone', wrong))[0]).toBe(400)
})

test('the database keeps accounts apart on its own', async () => {
  await keep('phone', makeLock())
  await keep('bo', makeLock())
  const found = await asAccount(database.pool, ann, client => client.query('select account from recovery_locks'))
  expect(found.rows).toEqual([{ account: ann }])
  await expect(asAccount(database.pool, bo, client => client.query(
    'insert into recovery_locks (account, iv, data) values ($1, $2, $3)', [ann, randomBytes(12), randomBytes(48)]))).rejects.toThrow('row-level security')
})
