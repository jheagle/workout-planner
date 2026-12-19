import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { testEntry } from '../../test/testEntry'
import { listAllEntries } from './listAllEntries'
import { removeCopiedEntries } from './removeCopiedEntries'
import { removeEntry } from './removeEntry'
import { saveEntry } from './saveEntry'
import { updateEntry } from './updateEntry'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })

test('removes what was copied, from every day', async () => {
  await saveEntry(testEntry())
  await saveEntry(testEntry({ date: '2026-12-20' }))
  const copied = await listAllEntries()
  expect(copied.map(entry => entry.date)).toEqual(['2026-12-19', '2026-12-20'])
  expect(await removeCopiedEntries(copied)).toBe(2)
  expect(await listAllEntries()).toEqual([])
})

test('keeps what was added or changed after the copy', async () => {
  const gone = await saveEntry(testEntry())
  const edited = await saveEntry(testEntry())
  const copied = await listAllEntries()
  await removeEntry(gone._id)
  const changed = await updateEntry(edited._id, testEntry({ reps: 8 }))
  const added = await saveEntry(testEntry())
  expect(await removeCopiedEntries(copied)).toBe(0)
  expect(await listAllEntries()).toEqual([changed, added])
})
