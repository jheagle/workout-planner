import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import { testEntry } from '../../test/testEntry'
import { listEntries } from './listEntries'
import { saveEntry } from './saveEntry'

beforeEach(() => { vi.stubGlobal('indexedDB', new IDBFactory()) })

test('keeps the entry on the device, with an _id of its own', async () => {
  const saved = await saveEntry(testEntry())
  expect(saved).toMatchObject(testEntry())
  expect(saved._id).toMatch(/^[0-9a-f-]{36}$/)
  expect(await listEntries('2026-12-19')).toEqual([saved])
})

test('keeps the time it was saved, so a day can be split into sessions later', async () => {
  const before = new Date().toISOString()
  const { saved_at } = await saveEntry(testEntry())
  expect(saved_at >= before && saved_at <= new Date().toISOString()).toBe(true)
})

test('the same line twice is two entries', async () => {
  const [first, second] = await Promise.all([saveEntry(testEntry()), saveEntry(testEntry())])
  expect(first._id).not.toBe(second._id)
  expect(await listEntries('2026-12-19')).toHaveLength(2)
})

test("rejects when the browser can't store it, so the form can say so", async () => {
  vi.stubGlobal('indexedDB', { open: () => { throw new DOMException('Storage is turned off', 'SecurityError') } })
  await expect(saveEntry(testEntry())).rejects.toThrow('Storage is turned off')
})
