// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Edit, Row } from '../../../../core/src/changes/types'
import { requestResult } from '../entries/requestResult'
import { compact } from './compact'
import { loadLog } from './loadLog'
import { openStore } from './openStore'
import { unlock } from './unlock'
import { withStore } from './withStore'
import type { StoredChange, StoredDevice, StoredSnapshot } from './types'

const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}` as const
const row = (number: number, reps = 8): Row => ({ _id: id(number), reps, note: 'left knee sore' }) as Row
const put = (number: number, reps?: number): Edit => ({ table: 'workouts', put: row(number, reps) })

const stored = () => withStore('readonly', async transaction => ({
  changes: await requestResult(transaction.objectStore('changes').getAll() as IDBRequest<StoredChange[]>),
  snapshot: await requestResult(transaction.objectStore('snapshot').get('this') as IDBRequest<StoredSnapshot | undefined>),
  device: await requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice | undefined>)
}))
const change = (work: (changes: IDBObjectStore) => IDBRequest) =>
  withStore('readwrite', transaction => requestResult(work(transaction.objectStore('changes'))))

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
})

test('saves, edits and removes records, and has them when opened again', async () => {
  const store = await openStore()
  expect(store.read('workouts')).toEqual([])
  await store.save([put(1), put(2)])
  await store.save([put(1, 10)])
  await store.save([{ table: 'workouts', remove: id(2) }])
  expect(store.read('workouts')).toEqual([row(1, 10)])
  expect((await openStore()).read('workouts')).toEqual([row(1, 10)])
})

test('nothing readable is stored, and the browser gives neither key out', async () => {
  await (await openStore()).save([put(1)])
  const { changes: [saved], device } = await stored()
  if (!saved || !device?.lock) throw new Error('Nothing was stored')
  const text = new TextDecoder('latin1').decode(saved.data)
  for (const word of ['knee', 'reps', 'workouts', id(1)]) expect(text).not.toContain(word)
  expect(Object.keys(saved).sort()).toEqual(['data', 'device', 'iv', 'number'])
  await expect(crypto.subtle.exportKey('raw', device.lock)).rejects.toThrow()
  await expect(crypto.subtle.exportKey('raw', (await unlock()).key)).rejects.toThrow()
})

test('saves at the same moment all land, in order', async () => {
  const store = await openStore()
  await Promise.all(Array.from({ length: 20 }, (_, index) => store.save([put(index)])))
  expect((await openStore()).read('workouts')).toHaveLength(20)
})

test('two tabs opened together share one key, and neither loses the other\'s saves', async () => {
  const [one, two] = await Promise.all([openStore(), openStore()])
  await Promise.all([one.save([put(1)]), two.save([put(2)]), one.save([put(3)]), two.save([put(4)])])
  await one.save([put(5)])
  expect(one.read('workouts')).toHaveLength(5)
  expect((await openStore()).read('workouts')).toHaveLength(5)
})

test('a save that fails stores nothing, changes nothing in memory, and the next one works', async () => {
  const store = await openStore()
  await store.save([put(1)])
  const { changes: [first] } = await stored()
  const changes = await withStore('readonly', transaction => Promise.resolve(transaction.objectStore('changes')))
  const add = vi.spyOn(Object.getPrototypeOf(changes) as IDBObjectStore, 'add')
  // The second of the two fails, as a full disk could make it
  add.mockImplementationOnce(function (this: IDBObjectStore, value: unknown) { return this.put(value) })
    .mockImplementationOnce(function (this: IDBObjectStore) { return this.add(first) })
  await expect(store.save([put(2), put(3)])).rejects.toThrow('constraint')
  add.mockRestore()
  expect(store.read('workouts')).toEqual([row(1)])
  expect((await stored()).changes).toHaveLength(1)
  await store.save([put(4)])
  expect((await openStore()).read('workouts')).toEqual([row(1), row(4)])
})

test('many changes become a snapshot when opened, with nothing lost', async () => {
  const store = await openStore()
  await store.save(Array.from({ length: 499 }, (_, index) => put(index % 50, index)))
  await openStore()
  expect((await stored()).snapshot).toBeUndefined()
  await store.save([put(50)])
  const opened = await openStore()
  const { changes, snapshot } = await stored()
  expect([changes.length, snapshot?.version]).toEqual([0, 1])
  await opened.save([put(51)])
  // The first tab still has the changes the snapshot replaced
  await store.save([put(52)])
  const again = (await openStore()).read('workouts')
  expect(again).toHaveLength(53)
  expect(again).toEqual(expect.arrayContaining([row(48, 498), row(50), row(51), row(52)]))
})

test('a snapshot from a tab that is behind keeps newer changes, and never replaces a newer snapshot', async () => {
  const store = await openStore()
  await store.save([put(1)])
  const unlocked = await unlock()
  const behind = await loadLog(unlocked)
  await store.save([put(2)])
  await compact(unlocked, behind)
  expect((await openStore()).read('workouts')).toEqual([row(1), row(2)])
  await compact(unlocked, await loadLog(unlocked))
  await compact(unlocked, behind)
  expect((await stored()).snapshot?.version).toBe(2)
  expect((await openStore()).read('workouts')).toEqual([row(1), row(2)])
})

test('altered, moved or missing changes are noticed, the newest too', async () => {
  const store = await openStore()
  await store.save([put(1), put(2), put(3)])
  const [first, second, third] = (await stored()).changes as [StoredChange, StoredChange, StoredChange]
  const bytes = new Uint8Array(second.data.slice(0))
  bytes[5] = (bytes[5] ?? 0) ^ 1
  await change(changes => changes.put({ ...second, data: bytes.buffer }))
  await expect(openStore()).rejects.toThrow('altered')
  await change(changes => changes.put({ ...first, number: 2 }))
  await expect(openStore()).rejects.toThrow('altered')
  await change(changes => changes.delete([second.device, 2]))
  await expect(openStore()).rejects.toThrow('is missing change 2')
  await change(changes => changes.put(second))
  await change(changes => changes.delete([third.device, 3]))
  await expect(openStore()).rejects.toThrow('newest changes on this device are missing')
})

test('edits made from the data as it is now stay right when another tab saves first', async () => {
  const [one, two] = await Promise.all([openStore(), openStore()])
  const addNext = (store: typeof one) => store.save(now => [put(now.read('workouts').length + 1)])
  await Promise.all([addNext(one), addNext(two), addNext(one), addNext(two)])
  expect((await openStore()).read('workouts')).toEqual([row(1), row(2), row(3), row(4)])
})

test('remembers a removed record', async () => {
  const store = await openStore()
  await store.save([put(1)])
  await store.save([{ table: 'workouts', remove: id(1) }])
  expect([store.read('workouts'), store.knows('workouts', id(1)), store.knows('workouts', id(2))]).toEqual([[], true, false])
})

test('never starts again over data it has no key for', async () => {
  await (await openStore()).save([put(1)])
  await withStore('readwrite', transaction => requestResult(transaction.objectStore('device').clear()))
  await expect(openStore()).rejects.toThrow('The key to the data on this device is gone')
  expect((await stored()).changes).toHaveLength(1)
})

test('rejects when storage is turned off', async () => {
  vi.stubGlobal('indexedDB', { open: () => { throw new DOMException('Storage is turned off', 'SecurityError') } })
  await expect(openStore()).rejects.toThrow('Storage is turned off')
})
