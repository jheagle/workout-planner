// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Row } from '../../../../core/src/changes/types'
import { findKeyState } from '../key/findKeyState'
import { keepRecoveryKey } from '../key/keepRecoveryKey'
import { takeDataKey } from '../key/takeDataKey'
import type { KeyServer } from '../key/types'
import { writeRecoveryKey } from '../key/writeRecoveryKey'
import { openStore } from '../store/openStore'
import type { Sealed } from '../store/types'
import { fromBase64 } from '../sync/fromBase64'
import { toBase64 } from '../sync/toBase64'
import type { PlacedChange, SyncServer } from '../sync/types'
import { fakePasskeys } from '../../test/fakePasskeys'
import type { FakePasskeys } from '../../test/fakePasskeys'
import { addPasskey } from './addPasskey'
import { fromBase64Url, toBase64Url } from './base64Url'
import { passkeyServer } from './passkeyServer'
import { signInWithPasskey } from './signInWithPasskey'

const ACCOUNT = '00000000-0000-4000-8000-000000000900'
const WORKOUT = '00000000-0000-4000-8000-000000000001'
const SECRET = new Uint8Array(32).fill(7)

let browser: FakePasskeys
let recovery: Sealed | null
let sent: Array<[string, string]>
let kept: { passkey: { id: string }, lock: { iv: string, data: string } | null } | undefined
const keys: KeyServer = {
  find: () => Promise.resolve({ account: ACCOUNT, lock: recovery }),
  keep: lock => { recovery = lock; return Promise.resolve() }
}
const server = passkeyServer('/sync')

const answer = (url: string, { method = 'GET', body }: RequestInit = {}): Promise<Response> => {
  const text = typeof body === 'string' ? body : ''
  sent.push([`${method} ${url}`, text])
  if (url === '/sync/passkeys/challenge') return Promise.resolve(Response.json({ challenge: 'Y2hhbGxlbmdl' }))
  if (url === '/sync/session') return Promise.resolve(Response.json({ email: 'ann@example.com', account: ACCOUNT, lock: kept?.lock ?? null }))
  if (method === 'POST') kept = JSON.parse(text) as typeof kept
  if (method === 'DELETE') kept = undefined
  const passkeys = kept ? [{ id: kept.passkey.id, canUnlock: kept.lock !== null, createdAt: '2026-12-28T12:00:00.000Z', lastUsed: null }] : []
  return Promise.resolve(Response.json({ passkeys }))
}
const newDevice = () => { vi.stubGlobal('indexedDB', new IDBFactory()) }

beforeEach(async () => {
  browser = fakePasskeys(SECRET)
  ;[sent, kept, recovery] = [[], undefined, null]
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.stubGlobal('fetch', vi.fn(answer))
  newDevice()
  await keepRecoveryKey(await writeRecoveryKey(), keys)
})
afterEach(() => { vi.unstubAllGlobals() })

test('a passkey from one device signs in and opens the workouts on another', async () => {
  const list: PlacedChange[] = []
  const changes: SyncServer = {
    send: added => { added.forEach(change => { list.push({ ...change, place: list.length + 1 }) }); return Promise.resolve() },
    list: after => Promise.resolve({ changes: list.slice(after), more: false })
  }
  const first = await openStore()
  await first.save([{ table: 'workouts', put: { _id: WORKOUT, reps: 8 } as Row }])
  await first.sync(changes)
  expect(await addPasskey('ann@example.com', server, keys)).toBe(true)

  newDevice()
  expect(await signInWithPasskey(server)).toBe('ann@example.com')
  expect(await findKeyState(keys)).toBe('ready')
  const second = await openStore()
  await second.sync(changes)
  expect(second.read('workouts')).toMatchObject([{ _id: WORKOUT, reps: 8 }])
})

test("the passkey's secret is never sent", async () => {
  await addPasskey('ann@example.com', server, keys)
  await signInWithPasskey(server)
  const all = JSON.stringify(sent)
  expect(all).toContain('signature')
  for (const form of [toBase64Url(SECRET.buffer), toBase64(SECRET), '07'.repeat(8), '7,7,7', 'prf']) {
    expect(all).not.toContain(form)
  }
})

test('one that gives its secret only when used is used once more', async () => {
  browser.gives = 'used'
  expect(await addPasskey('ann@example.com', server, keys)).toBe(true)
  newDevice()
  await signInWithPasskey(server)
  expect(await findKeyState(keys)).toBe('ready')
})

test('one without a secret only signs in, and the recovery key is still asked', async () => {
  browser.gives = 'never'
  expect(await addPasskey('ann@example.com', server, keys)).toBe(false)
  expect(kept?.lock).toBeNull()
  newDevice()
  expect(await signInWithPasskey(server)).toBe('ann@example.com')
  expect(await findKeyState(keys)).toBe('locked')
})

test('a secret given as a plain array, as 1Password does, is the same secret', async () => {
  browser.odd = [...SECRET]
  expect(await addPasskey('ann@example.com', server, keys)).toBe(true)
  browser.odd = undefined
  newDevice()
  await signInWithPasskey(server)
  expect(await findKeyState(keys)).toBe('ready')
})

test.each([['text', toBase64(SECRET)], ['an empty one', new ArrayBuffer(0)], ['a short one', new Uint8Array(16)], ['an object', { 0: 7 }]])(
  'a secret in another form (%s) locks nothing', async (_name, odd) => {
    browser.odd = odd
    expect(await addPasskey('ann@example.com', server, keys)).toBe(false)
    expect(kept?.lock).toBeNull()
  })

test('a lock that another secret made does not open, and signing in still works', async () => {
  await addPasskey('ann@example.com', server, keys)
  fakePasskeys(new Uint8Array(32).fill(8))
  newDevice()
  expect(await signInWithPasskey(server)).toBe('ann@example.com')
  expect(await findKeyState(keys)).toBe('locked')
})

test("without the account's key on this device, no passkey is made", async () => {
  newDevice()
  await expect(addPasskey('ann@example.com', server, keys)).rejects.toThrow("doesn't have the account's key")
  expect(browser.made).toEqual([])
})

test('the browser is told which ones there are, and to ask for a fingerprint, face or PIN', async () => {
  await addPasskey('ann@example.com', server, keys)
  await addPasskey('ann@example.com', server, keys)
  expect(browser.made[0]?.excludeCredentials).toEqual([])
  expect(browser.made[1]).toMatchObject({
    excludeCredentials: [{ type: 'public-key', id: fromBase64Url('cGFzc2tleQ') }],
    authenticatorSelection: { residentKey: 'required', userVerification: 'required' }
  })
})

test('the format: a key locked before still opens', async () => {
  newDevice()
  const lock = { iv: fromBase64('AAECAwQFBgcICQoL'), data: fromBase64('/srAJclYyLMu+I4I4PGlkf2FCvWe6eDFyKvkaKnMdocIIpDILAVLFOENnr5JdBEh').buffer }
  expect(await takeDataKey(lock, SECRET, ACCOUNT, 'recovery')).toBe(false)
  expect(await takeDataKey(lock, SECRET, ACCOUNT, 'passkey')).toBe(true)
})
