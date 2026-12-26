// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Edit, Row } from '../../../../core/src/changes/types'
import { requestResult } from '../entries/requestResult'
import { compact } from '../store/compact'
import { loadLog } from '../store/loadLog'
import { openStore } from '../store/openStore'
import type { StoredChange, StoredDevice, UserStore } from '../store/types'
import { unlock } from '../store/unlock'
import { withStore } from '../store/withStore'
import type { PlacedChange, SyncServer } from './types'

const id = (number: number) => `00000000-0000-4000-8000-${String(number).padStart(12, '0')}` as const
const row = (number: number, reps = 8): Row => ({ _id: id(number), reps }) as Row
const put = (number: number, reps?: number): Edit => ({ table: 'workouts', put: row(number, reps) })
const rows = (store: UserStore) => store.read('workouts').sort((a, b) => a._id < b._id ? -1 : 1)

const device = () => withStore('readonly', transaction =>
  requestResult(transaction.objectStore('device').get('this') as IDBRequest<StoredDevice>))

/** Follows the real server's rules (sync/src/entries): no gaps, no second version of a change, a page at a time. */
const fakeServer = (page = 100) => {
  const list: PlacedChange[] = []
  const server: SyncServer = {
    send: vi.fn((changes: readonly StoredChange[]) => {
      for (const change of changes) {
        const its = list.filter(({ device }) => device === change.device)
        const same = its.find(({ number }) => number === change.number)
        if (same && String(new Uint8Array(same.data)) !== String(new Uint8Array(change.data))) return Promise.reject(new Error('A different one is stored'))
        if (same) continue
        if (change.number !== its.length + 1) return Promise.reject(new Error(`Number ${String(its.length + 1)} is missing`))
        list.push({ ...change, place: list.length + 1 })
      }
      return Promise.resolve()
    }),
    list: after => Promise.resolve({ changes: list.slice(after, after + page), more: list.length > after + page })
  }
  return { server, list }
}

const phone = new Map<'one' | 'two', IDBFactory>()
/** Go on as the other phone. */
const switchTo = (name: 'one' | 'two') => { vi.stubGlobal('indexedDB', phone.get(name)) }

/** Two phones with one account's key. Sharing the key is the sign-in's work (WP-52), so here it's copied. */
const twoPhones = async (): Promise<[UserStore, UserStore]> => {
  switchTo('one')
  const one = await openStore()
  const first = await device()
  switchTo('two')
  await withStore('readwrite', transaction =>
    requestResult(transaction.objectStore('device').put({ ...first, device: crypto.randomUUID() } satisfies StoredDevice, 'this')))
  return [one, await openStore()]
}
const sync = async (name: 'one' | 'two', store: UserStore, server: SyncServer) => {
  switchTo(name)
  await store.sync(server)
}
const save = async (name: 'one' | 'two', store: UserStore, ...edits: Edit[]) => {
  switchTo(name)
  await store.save(edits)
}

beforeEach(() => {
  phone.set('one', new IDBFactory()).set('two', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  switchTo('one')
})

test('two phones end up with the same data, also after opening it again', async () => {
  const { server } = fakeServer()
  const [one, two] = await twoPhones()
  await save('one', one, put(1), put(2))
  await save('two', two, put(3))
  await sync('one', one, server)
  await sync('two', two, server)
  await sync('one', one, server)
  expect(rows(one)).toEqual([row(1), row(2), row(3)])
  expect(rows(two)).toEqual(rows(one))
  switchTo('one')
  expect(rows(await openStore())).toEqual(rows(one))
  switchTo('two')
  expect(rows(await openStore())).toEqual(rows(one))
})

test('the latest edit of a record wins on both, whichever phone syncs first, and a removed one stays removed', async () => {
  const { server } = fakeServer()
  const [one, two] = await twoPhones()
  await save('one', one, put(1), put(2))
  await sync('one', one, server)
  await sync('two', two, server)
  vi.setSystemTime(Date.now() + 1000)
  await save('one', one, put(1, 10), { table: 'workouts', remove: id(2) })
  vi.setSystemTime(Date.now() + 1000)
  await save('two', two, put(1, 12))
  vi.useRealTimers()
  await sync('two', two, server)
  await sync('one', one, server)
  await sync('two', two, server)
  expect(rows(one)).toEqual([row(1, 12)])
  expect(rows(two)).toEqual([row(1, 12)])
})

test('turning it on sends everything, also what is only in a snapshot, and older edits still lose', async () => {
  const { server, list } = fakeServer()
  const [one, two] = await twoPhones()
  await save('two', two, put(1, 1))
  vi.setSystemTime(Date.now() + 1000)
  await save('one', one, ...Array.from({ length: 30 }, (_, index) => put(index)))
  await save('one', one, { table: 'workouts', remove: id(5) })
  vi.useRealTimers()
  const unlocked = await unlock()
  await compact(unlocked, await loadLog(unlocked))
  await sync('one', one, server)
  expect(list).toHaveLength(30)
  await sync('two', two, server)
  await sync('one', one, server)
  expect(rows(two)).toHaveLength(29)
  // Phone two wrote its own version of record 1 earlier
  expect(rows(two)).toContainEqual(row(1))
  expect(rows(one)).toEqual(rows(two))
})

test('a snapshot keeps the changes that still have to be sent', async () => {
  const { server, list } = fakeServer()
  const store = await openStore()
  await store.save([put(1)])
  await store.sync(server)
  await store.save([put(2), put(3)])
  const unlocked = await unlock()
  await compact(unlocked, await loadLog(unlocked))
  const again = await openStore()
  expect(rows(again)).toEqual([row(1), row(2), row(3)])
  await again.sync(server)
  expect(list.map(({ number }) => number)).toEqual([1, 2, 3])
})

test('after a lost answer or no connection, the next sync goes on, and nothing is doubled', async () => {
  const { server, list } = fakeServer()
  const store = await openStore()
  await store.save([put(1), put(2)])
  const lost: SyncServer = { ...server, send: async changes => { await server.send(changes); throw new TypeError('Failed to fetch') } }
  await expect(store.sync(lost)).rejects.toThrow('Failed to fetch')
  await store.save([put(3)])
  await expect(store.sync({ ...server, list: () => Promise.reject(new TypeError('Failed to fetch')) })).rejects.toThrow('Failed to fetch')
  expect(rows(store)).toEqual([row(1), row(2), row(3)])
  await store.sync(server)
  expect(list.map(({ number }) => number)).toEqual([1, 2, 3])
})

test('many changes go in several requests and come in several answers', async () => {
  const { server, list } = fakeServer(150)
  const [one, two] = await twoPhones()
  await save('one', one, ...Array.from({ length: 900 }, (_, index) => put(index)))
  await sync('one', one, server)
  expect(list).toHaveLength(900)
  expect(vi.mocked(server.send).mock.calls.map(([changes]) => changes.length)).toEqual([400, 400, 100])
  await sync('two', two, server)
  expect(rows(two)).toHaveLength(900)
})

test('a set saved while a sync waits for the server is kept, and sent the next time at the latest', async () => {
  const { server, list } = fakeServer()
  const store = await openStore()
  await store.save([put(1)])
  let saved = false
  await store.sync({ ...server, list: async after => {
    // Resolves while the sync is still going: saving never waits for the network
    if (!saved) await store.save([put(2)])
    saved = true
    return server.list(after)
  } })
  await store.sync(server)
  expect(rows(store)).toEqual([row(1), row(2)])
  expect(list).toHaveLength(2)
})

test('two tabs syncing and saving at once lose nothing', async () => {
  const { server, list } = fakeServer()
  const first = await openStore()
  await first.save([put(0)])
  await first.sync(server)
  const [one, two] = await Promise.all([openStore(), openStore()])
  await Promise.all([one.save([put(1)]), two.sync(server), two.save([put(2)]), one.sync(server), one.save([put(3)]), two.sync(server)])
  await one.sync(server)
  expect(list.map(({ number }) => number)).toEqual([1, 2, 3, 4])
  expect(rows(await openStore())).toHaveLength(4)
})

test('a set another tab saves while sync is being turned on is kept', async () => {
  const { server } = fakeServer()
  const [tab, other] = [await openStore(), await openStore()]
  await tab.save([put(1)])
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle)
  // The other tab gets in between reading the old log and writing the new one
  const spy = vi.spyOn(crypto.subtle, 'encrypt').mockImplementationOnce(async (...given) => {
    await other.save([put(2)])
    return encrypt(...given)
  })
  await tab.sync(server)
  spy.mockRestore()
  expect(rows(await openStore())).toEqual([row(1), row(2)])
})

test("a tab from before sync was turned on can't save into the new log", async () => {
  const { server } = fakeServer()
  const [old, tab] = [await openStore(), await openStore()]
  await tab.save([put(1)])
  await tab.sync(server)
  await expect(old.save([put(2)])).rejects.toThrow('Load the page again')
  expect(rows(await openStore())).toEqual([row(1)])
})

test.each<[string, (changes: PlacedChange[]) => PlacedChange[], string]>([
  ['altered', ([first, ...rest]) => first ? [{ ...first, data: first.data.slice(0).slice(1) }, ...rest] : [], 'altered'],
  ['left out', ([, ...rest]) => rest, 'is missing change 1'],
  ['given another number', ([first, second]) => first && second ? [{ ...second, number: 1, place: 1 }, { ...first, number: 2, place: 2 }] : [], 'altered'],
  ['out of order', changes => [...changes].reverse(), 'out of order']
])('a change that was %s is refused, and nothing from it is stored', async (_, tamper, message) => {
  const { server, list } = fakeServer()
  const [one, two] = await twoPhones()
  await save('one', one, put(1), put(2))
  await sync('one', one, server)
  await save('two', two, put(9))
  await expect(sync('two', two, { ...server, list: () => Promise.resolve({ changes: tamper([...list]), more: false }) })).rejects.toThrow(message)
  expect(rows(two)).toEqual([row(9)])
  await sync('two', two, server)
  expect(rows(two)).toHaveLength(3)
})

test('a phone put back to an older copy of its data stops, rather than use the same numbers again', async () => {
  const { server } = fakeServer()
  const store = await openStore()
  await store.save([put(1)])
  await store.sync(server)
  const older = await device()
  await store.save([put(2)])
  await store.sync(server)
  await withStore('readwrite', async transaction => {
    await requestResult(transaction.objectStore('changes').delete([older.device, 2]))
    await requestResult(transaction.objectStore('device').put(older, 'this'))
  })
  await expect((await openStore()).sync(server)).rejects.toThrow("aren't on it any more")
})
