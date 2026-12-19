import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { testEntry } from '../../test/testEntry'
import { listEntries } from './listEntries'
import { saveEntry } from './saveEntry'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })

test("gives only that day's entries, in the order they were saved", async () => {
  const saved = []
  for (const reps of [12, 8, 10, 4]) saved.push(await saveEntry(testEntry({ reps })))
  await saveEntry(testEntry({ date: '2026-12-20' }))
  expect(await listEntries('2026-12-19')).toEqual(saved)
})

test('a day with nothing logged has no entries', async () => {
  expect(await listEntries('2026-12-19')).toEqual([])
})
