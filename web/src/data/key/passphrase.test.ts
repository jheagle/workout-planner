// @vitest-environment node
import { argon2id } from '@noble/hashes/argon2.js'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Edit, Row } from '../../../../core/src/changes/types'
import { fromBase64 } from '../sync/fromBase64'
import { toBase64 } from '../sync/toBase64'
import { openStore } from '../store/openStore'
import { readDevice } from '../store/readDevice'
import type { Sealed } from '../store/types'
import { withStore } from '../store/withStore'
import { joinWithPassphrase } from './joinWithPassphrase'
import { keepRecoveryKey } from './keepRecoveryKey'
import { MOST } from './passphrase'
import { passphraseServer } from './passphraseServer'
import { setPassphrase } from './setPassphrase'
import { stretchPassphrase } from './stretchPassphrase'
import type { KeyServer, PassphraseLock, PassphraseServer } from './types'
import { writeRecoveryKey } from './writeRecoveryKey'

// The real cost takes most of a second each time
vi.mock('./passphrase', async load => ({ ...await load<object>(), COST: { memory: 64, passes: 2 } }))

const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}` as const
const put = (number: number): Edit => ({ table: 'workouts', put: { _id: id(number), reps: 8 } as Row })
const PASSPHRASE = 'Four café plates, stacked'

/** One account on the server. */
const fakeServer = (account = id(900)) => {
  const kept: { lock: PassphraseLock | null } = { lock: null }
  let recovery: Sealed | null = null
  const keys: KeyServer = { find: () => Promise.resolve({ account, lock: recovery }), keep: lock => { recovery = lock; return Promise.resolve() } }
  const server: PassphraseServer = {
    find: () => Promise.resolve({ account, lock: kept.lock }),
    keep: lock => { kept.lock = lock; return Promise.resolve() },
    forget: () => { kept.lock = null; return Promise.resolve() }
  }
  return { keys, server, kept }
}
const takeNewPhone = () => { vi.stubGlobal('indexedDB', new IDBFactory()) }

beforeEach(() => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  takeNewPhone()
})
afterEach(() => { vi.unstubAllGlobals() })

test('the library gives what RFC 9106 says for Argon2id', () => {
  const made = argon2id(new Uint8Array(32).fill(1), new Uint8Array(16).fill(2),
    { m: 32, t: 3, p: 4, dkLen: 32, key: new Uint8Array(8).fill(3), personalization: new Uint8Array(12).fill(4) })
  // Its tag, 0d 64 0d f5 ... 01 e6 59
  expect(toBase64(made)).toBe('DWQN9Y14dmwIwDejSotTydAe8EUtdbZetSUg6WsB5lk=')
})

test("the format: a key locked by other code (Node's own Argon2id) opens", async () => {
  const { server, kept } = fakeServer()
  kept.lock = {
    salt: Uint8Array.from({ length: 16 }, (_, index) => index + 1), memory: 19456, passes: 2,
    iv: fromBase64('MjM0NTY3ODk6Ozw9'), data: fromBase64('3DOyHuHE35BQlwf7x7wVoNBa9/6BLesUD0Kjo1x/jCTqsINuGzY5OQJgQUnGEJcK').buffer
  }
  expect(toBase64(await stretchPassphrase(PASSPHRASE, kept.lock))).toBe('gX+QmazSi9p14Uj6CEas3pUPDDKfNKfp0HS14j0V0/M=')
  expect(await joinWithPassphrase(PASSPHRASE, server)).toBe(true)
})

test('a new phone gets the key with the passphrase, however it was typed, and keeps what was logged there', async () => {
  const { keys, server } = fakeServer()
  await keepRecoveryKey(await writeRecoveryKey(), keys)
  expect(await setPassphrase(PASSPHRASE, server)).toBe(true)

  takeNewPhone()
  await (await openStore()).save([put(2)])
  // An e with a separate accent, and the space a phone's keyboard adds
  expect(await joinWithPassphrase('Four  cafe\u0301 plates, stacked ', server)).toBe(true)
  expect((await openStore()).read('workouts').map(({ _id }) => _id)).toEqual([id(2)])
})

test('a wrong passphrase changes nothing, and capitals matter', async () => {
  const { keys, server } = fakeServer()
  await keepRecoveryKey(await writeRecoveryKey(), keys)
  await setPassphrase(PASSPHRASE, server)
  takeNewPhone()
  await (await openStore()).save([put(2)])
  const before = await withStore('readonly', readDevice)
  for (const wrong of [PASSPHRASE.toLowerCase(), 'something else entirely', '']) expect(await joinWithPassphrase(wrong, server)).toBe(false)
  expect(await withStore('readonly', readDevice)).toEqual(before)
})

test('a new passphrase takes the place of the old one, with another salt each time', async () => {
  const { keys, server, kept } = fakeServer()
  await keepRecoveryKey(await writeRecoveryKey(), keys)
  await setPassphrase(PASSPHRASE, server)
  const first = kept.lock
  await setPassphrase('another long passphrase', server)
  expect(kept.lock?.salt).not.toEqual(first?.salt)
  takeNewPhone()
  expect(await joinWithPassphrase(PASSPHRASE, server)).toBe(false)
  expect(await joinWithPassphrase('another long passphrase', server)).toBe(true)
})

test('a short one is refused, and spaces do not make it longer', async () => {
  const { keys, server, kept } = fakeServer()
  await keepRecoveryKey(await writeRecoveryKey(), keys)
  for (const short of ['', 'fourteen chars', `  a${' '.repeat(20)}b  `, '🏋️'.repeat(7)]) expect(await setPassphrase(short, server)).toBe(false)
  expect(kept.lock).toBeNull()
  expect(await setPassphrase('fifteen, enough', server)).toBe(true)
})

test("a device without the account's key can't set one, and it can't be opened for another account", async () => {
  const { keys, server, kept } = fakeServer()
  await openStore()
  await expect(setPassphrase(PASSPHRASE, server)).rejects.toThrow("doesn't have the account's key")
  await keepRecoveryKey(await writeRecoveryKey(), keys)
  await setPassphrase(PASSPHRASE, server)
  takeNewPhone()
  const other = fakeServer(id(901))
  await expect(joinWithPassphrase(PASSPHRASE, other.server)).rejects.toThrow('no passphrase')
  other.kept.lock = kept.lock
  expect(await joinWithPassphrase(PASSPHRASE, other.server)).toBe(false)
})

test('a lock that would freeze the phone is refused', async () => {
  const salt = new Uint8Array(16)
  await expect(stretchPassphrase(PASSPHRASE, { salt, memory: MOST.memory + 1, passes: 2 })).rejects.toThrow('costs too much')
  await expect(stretchPassphrase(PASSPHRASE, { salt, memory: 64, passes: MOST.passes + 1 })).rejects.toThrow('costs too much')
})

test('the server gets the lock and how it was stretched, never the passphrase, and gives the same back', async () => {
  const lock: PassphraseLock = { salt: new Uint8Array(16).fill(1), memory: 65536, passes: 3, iv: new Uint8Array(12).fill(2), data: new Uint8Array(48).fill(3).buffer }
  const asked: [string, RequestInit][] = []
  const answers: unknown[] = [{}, {}]
  vi.stubGlobal('fetch', (url: string, options: RequestInit) => {
    asked.push([url, options])
    return Promise.resolve(Response.json(answers.shift()))
  })
  const server = passphraseServer('/sync')
  await server.keep(lock)
  await server.forget()
  expect(asked.map(([url, { method }]) => [url, method])).toEqual([['/sync/key/passphrase', 'POST'], ['/sync/key/passphrase', 'DELETE']])
  const sent = JSON.parse(asked[0]?.[1].body as string) as Record<string, unknown>
  expect(Object.keys(sent).sort()).toEqual(['data', 'iv', 'memory', 'passes', 'salt'])
  // The last one is a server from before this
  answers.push({ account: id(900), lock: null, passphrase: sent }, { account: id(900), lock: null, passphrase: null }, { account: id(900), lock: null })
  expect(await server.find()).toEqual({ account: id(900), lock })
  for (let times = 0; times < 2; times++) expect(await server.find()).toEqual({ account: id(900), lock: null })
})
