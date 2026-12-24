import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import type { SavedEntry } from '../../../../core/src/logging/types'
import { testEntry } from '../../test/testEntry'
import { forgetStore } from '../store/userStore'
import { listAllEntries } from './listAllEntries'
import { removeEntry } from './removeEntry'
import { requestResult } from './requestResult'
import { saveEntry } from './saveEntry'
import { withEntries } from './withEntries'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })

const oldEntry = (order: number): SavedEntry =>
  ({ ...testEntry({ reps: order }), _id: crypto.randomUUID(), order, saved_at: '2026-12-19T15:00:00.000Z' })
/** Save entries the way the app did before the encrypted store. */
const saveOld = (entries: SavedEntry[]) =>
  withEntries('readwrite', store => Promise.all(entries.map(entry => requestResult(store.add(entry)))))
const countOld = () => withEntries('readonly', store => requestResult(store.count()))

test('entries from before the encrypted store move into it, as they were', async () => {
  const old = [oldEntry(1), oldEntry(2)]
  await saveOld(old)
  expect(await listAllEntries()).toEqual(old)
  expect(await countOld()).toBe(0)
  expect(await saveEntry(testEntry())).toMatchObject({ order: 3 })
})

test('a move that stopped halfway neither doubles an entry nor brings back a removed one', async () => {
  const [kept, removed] = [oldEntry(1), oldEntry(2)]
  await saveOld([kept, removed])
  await listAllEntries()
  await removeEntry(removed._id)
  // As if they had never been removed from the old place
  await saveOld([kept, removed])
  forgetStore()
  expect(await listAllEntries()).toEqual([kept])
  expect(await countOld()).toBe(0)
})
