import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { testEntry } from '../../test/testEntry'
import { listEntries } from './listEntries'
import { removeEntry } from './removeEntry'
import { saveEntry } from './saveEntry'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })

test('removes only that entry, and removing it again is fine', async () => {
  const first = await saveEntry(testEntry())
  const second = await saveEntry(testEntry())
  await removeEntry(first._id)
  await removeEntry(first._id)
  expect(await listEntries('2026-12-19')).toEqual([second])
})
