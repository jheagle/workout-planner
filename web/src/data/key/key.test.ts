// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Edit, Row } from '../../../../core/src/changes/types'
import { ServerRefusal } from '../sync/askServer'
import { fromBase64 } from '../sync/fromBase64'
import type { PlacedChange, SyncServer } from '../sync/types'
import { openStore } from '../store/openStore'
import { readDevice } from '../store/readDevice'
import type { Sealed, UserStore } from '../store/types'
import { unlock } from '../store/unlock'
import { withStore } from '../store/withStore'
import { findKeyState } from './findKeyState'
import { joinAccount } from './joinAccount'
import { keepRecoveryKey } from './keepRecoveryKey'
import { keyServer } from './keyServer'
import { readRecoveryKey } from './readRecoveryKey'
import type { KeyServer } from './types'
import { writeRecoveryKey } from './writeRecoveryKey'

const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}` as const
const put = (number: number): Edit => ({ table: 'workouts', put: { _id: id(number), reps: 8 } as Row })
const ids = (store: UserStore) => store.read('workouts').map(({ _id }) => _id).sort()

/** One account on the server: its locked key and its changes. */
const fakeServer = (account = id(900)) => {
  const kept: { lock: Sealed | null } = { lock: null }
  const list: PlacedChange[] = []
  const keys: KeyServer = {
    find: () => Promise.resolve({ account, lock: kept.lock }),
    keep: lock => {
      if (kept.lock) return Promise.reject(new ServerRefusal(409, 'This account has a key already'))
      kept.lock = lock
      return Promise.resolve()
    }
  }
  const changes: SyncServer = {
    send: sent => { sent.forEach(change => { list.push({ ...change, place: list.length + 1 }) }); return Promise.resolve() },
    list: after => Promise.resolve({ changes: list.slice(after), more: false })
  }
  return { keys, changes, kept }
}

/** Go on as a phone that's new, or one from before. */
const takePhone = (phone = new IDBFactory()) => { vi.stubGlobal('indexedDB', phone); return phone }

beforeEach(() => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  takePhone()
})

const counting = Uint8Array.from({ length: 32 }, (_, index) => index + 1)

test('the format: a recovery key and a locked key made by other code (assets/js/crypto, until December 2026) are read the same', async () => {
  const written = '0410-6105-0R3G-G28A-1C60-T3GF-208H-44RM-2MB1-E60S-38DH-R78Y-3WGA-W88'
  expect(await writeRecoveryKey(counting)).toBe(written)
  const { keys, kept } = fakeServer(id(900))
  kept.lock = {
    iv: fromBase64('E43Dj0hMynEPThvX'),
    data: fromBase64('0+cPrqOKExvWzP8KQGNJIiGKLN/Kc4wbStgLeYhne/EKuHUJUngEOQGkTFw3U2c5').buffer
  }
  expect(await joinAccount(written, keys)).toBe(true)
})

describe('the recovery key', () => {

  test('is 55 letters and digits in groups of four, another one each time', async () => {
    const [one, two] = [await writeRecoveryKey(), await writeRecoveryKey()]
    expect(one).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){13}[0-9A-HJKMNP-TV-Z]{3}$/)
    expect(one).not.toBe(two)
  })

  test('is read back as people type it', async () => {
    const key = await writeRecoveryKey(counting)
    const forms = [key, key.toLowerCase(), key.replaceAll('-', ' '), key.replaceAll('-', ''), ` ${key}\n`, key.replaceAll('-', '–'),
      key.replaceAll('0', 'o').replaceAll('1', 'l'), key.replaceAll('0', 'O').replaceAll('1', 'I')]
    for (const form of forms) expect(await readRecoveryKey(form)).toEqual(counting)
  })

  test('any one wrong character is noticed, and so are swapped, missing and extra ones', async () => {
    const key = (await writeRecoveryKey(counting)).replaceAll('-', '')
    let missed = 0
    for (let place = 0; place < key.length; place++) {
      const other = key[place] === '7' ? '8' : '7'
      if (await readRecoveryKey(key.slice(0, place) + other + key.slice(place + 1))) missed++
    }
    expect(missed).toBe(0)
    for (const wrong of [key.slice(0, 54), `${key}0`, '', 'U'.repeat(55), `${key.slice(0, 2)}${key[3] ?? ''}${key[2] ?? ''}${key.slice(4)}`]) {
      expect(await readRecoveryKey(wrong)).toBeNull()
    }
  })
})

test('a second phone gets the key with the recovery key, and both phones end up with everything', async () => {
  const { keys, changes } = fakeServer()
  const first = takePhone()
  const one = await openStore()
  await one.save([put(1)])
  expect(await findKeyState(keys)).toBe('new')
  const recoveryKey = await writeRecoveryKey()
  await keepRecoveryKey(recoveryKey, keys)
  expect(await findKeyState(keys)).toBe('ready')
  await one.sync(changes)

  const second = takePhone()
  await (await openStore()).save([put(2)])
  expect(await findKeyState(keys)).toBe('locked')
  expect(await joinAccount(recoveryKey.toLowerCase(), keys)).toBe(true)
  expect(await findKeyState(keys)).toBe('ready')
  const two = await openStore()
  // What was logged there before is kept
  expect(ids(two)).toEqual([id(2)])
  await two.sync(changes)
  expect(ids(two)).toEqual([id(1), id(2)])
  takePhone(first)
  await one.sync(changes)
  expect(ids(one)).toEqual([id(1), id(2)])
  takePhone(second)
  expect(ids(await openStore())).toEqual([id(1), id(2)])
  await expect(crypto.subtle.exportKey('raw', (await unlock()).key)).rejects.toThrow()
})

test('the wrong recovery key, or one with a typo, changes nothing', async () => {
  const { keys } = fakeServer()
  await keepRecoveryKey(await writeRecoveryKey(), keys)
  takePhone()
  await (await openStore()).save([put(2)])
  const before = await withStore('readonly', readDevice)
  expect(await joinAccount(await writeRecoveryKey(), keys)).toBe(false)
  expect(await joinAccount('ABCD', keys)).toBe(false)
  expect(await withStore('readonly', readDevice)).toEqual(before)
  expect(ids(await openStore())).toEqual([id(2)])
})

test('the server gets only the locked key, and it opens for that account only', async () => {
  const { keys, kept } = fakeServer()
  const recoveryKey = await writeRecoveryKey()
  await keepRecoveryKey(recoveryKey, keys)
  const lock = kept.lock
  if (!lock) throw new Error('Nothing was kept')
  expect([lock.iv.byteLength, lock.data.byteLength]).toEqual([12, 48])

  const other = fakeServer(id(901))
  other.kept.lock = lock
  takePhone()
  expect(await joinAccount(recoveryKey, other.keys)).toBe(false)
  expect(await joinAccount(recoveryKey, keys)).toBe(true)
})

test('when the answer gets lost, the same recovery key goes on from there', async () => {
  const { keys } = fakeServer()
  const store = await openStore()
  await store.save([put(1)])
  const recoveryKey = await writeRecoveryKey()
  const lost: KeyServer = { ...keys, keep: async lock => { await keys.keep(lock); throw new TypeError('Failed to fetch') } }
  await expect(keepRecoveryKey(recoveryKey, lost)).rejects.toThrow('Failed to fetch')
  expect(await findKeyState(keys)).toBe('locked')
  await expect(keepRecoveryKey(recoveryKey, keys)).rejects.toMatchObject({ status: 409 })
  expect(await joinAccount(recoveryKey, keys)).toBe(true)
  expect(await findKeyState(keys)).toBe('ready')
  expect(ids(await openStore())).toEqual([id(1)])
})

test("another account's data stays as it is", async () => {
  const [ann, bo] = [fakeServer(id(900)), fakeServer(id(901))]
  const recoveryKey = await writeRecoveryKey()
  takePhone()
  await keepRecoveryKey(recoveryKey, bo.keys)
  takePhone()
  await (await openStore()).save([put(1)])
  await keepRecoveryKey(await writeRecoveryKey(), ann.keys)
  expect(await findKeyState(bo.keys)).toBe('other')
  await expect(joinAccount(recoveryKey, bo.keys)).rejects.toThrow('another account')
  await expect(keepRecoveryKey(recoveryKey, bo.keys)).rejects.toThrow('another account')
  expect(await findKeyState(ann.keys)).toBe('ready')
})

test('a set another tab saves while the key changes is kept, and an old tab has to load again', async () => {
  const { keys } = fakeServer()
  const recoveryKey = await writeRecoveryKey()
  await keepRecoveryKey(recoveryKey, keys)
  takePhone()
  const tab = await openStore()
  await tab.save([put(1)])
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle)
  const spy = vi.spyOn(crypto.subtle, 'encrypt').mockImplementationOnce(async (...given) => {
    await tab.save([put(2)])
    return encrypt(...given)
  })
  expect(await joinAccount(recoveryKey, keys)).toBe(true)
  spy.mockRestore()
  expect(ids(await openStore())).toEqual([id(1), id(2)])
  await expect(tab.save([put(3)])).rejects.toThrow('Load the page again')
})

test('the locked key goes to the server and back unchanged', async () => {
  const lock: Sealed = { iv: Uint8Array.from({ length: 12 }, (_, index) => 250 - index), data: Uint8Array.from({ length: 48 }, (_, index) => index * 5).buffer }
  const fetch = vi.fn<(url: string, options?: RequestInit) => Promise<Response>>(() => Promise.resolve(new Response('{}')))
  vi.stubGlobal('fetch', fetch)
  await keyServer('/sync').keep(lock)
  const [url, options] = fetch.mock.calls[0] ?? []
  expect([url, options?.method]).toEqual(['/sync/key', 'POST'])
  fetch.mockResolvedValueOnce(new Response(`{"account":"${id(900)}","lock":${options?.body as string}}`))
  expect(await keyServer('/sync').find()).toEqual({ account: id(900), lock })
  fetch.mockResolvedValueOnce(new Response(`{"account":"${id(900)}","lock":null}`))
  expect(await keyServer('/sync').find()).toEqual({ account: id(900), lock: null })
})
