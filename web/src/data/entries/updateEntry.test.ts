import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { testEntry } from '../../test/testEntry'
import { listEntries } from './listEntries'
import { saveEntry } from './saveEntry'
import { updateEntry } from './updateEntry'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })

test('replaces the entry and keeps its _id, place and saved time', async () => {
  const first = await saveEntry(testEntry())
  const second = await saveEntry(testEntry({ reps: 8 }))
  const hold = { exercise_id: first.exercise_id, date: first.date, type: first.type, seconds: 30, weight: null }
  const updated = await updateEntry(first._id, hold)
  expect(updated).toEqual({ ...hold, _id: first._id, order: first.order, saved_at: first.saved_at })
  expect(await listEntries('2026-12-19')).toEqual([updated, second])
})

test("rejects an _id that isn't saved, and saves nothing", async () => {
  await expect(updateEntry(crypto.randomUUID(), testEntry())).rejects.toThrow('No saved entry')
  expect(await listEntries('2026-12-19')).toEqual([])
})
