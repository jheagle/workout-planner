import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { downloadText } from '../backup/downloadText'
import { readLastBackup } from '../data/backup/lastBackup'
import { listAllEntries } from '../data/entries/listAllEntries'
import { saveEntry } from '../data/entries/saveEntry'
import { openStore } from '../data/store/openStore'
import { deleteAllData } from '../data/store/deleteAllData'
import { userStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { testEntry } from '../test/testEntry'
import YourData from './YourData'

vi.mock('../backup/downloadText', () => ({ downloadText: vi.fn() }))

const onDeleted = vi.fn()
const open = async () => {
  const { container } = render(<YourData version={0} onBackup={vi.fn()} onDeleted={onDeleted} />)
  await userEvent.click(screen.getByRole('button', { name: 'Delete all my data' }))
  return container
}
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.clear()
  onDeleted.mockClear()
})
afterEach(cleanup)

test("shows what's stored, by kind", async () => {
  await saveEntry(testEntry({ date: '2026-12-19' }))
  await saveEntry(testEntry({ date: '2026-12-24' }))
  await (await userStore()).save([{ table: 'body_weights', put: { _id: crypto.randomUUID(), date: '2026-12-01' } as never }, { table: 'later', put: { _id: crypto.randomUUID() } }])
  render(<YourData version={0} onBackup={vi.fn()} onDeleted={onDeleted} />)
  expect(await screen.findByText('2 logged lines, 2026-12-19 to 2026-12-24')).toBeInTheDocument()
  expect(screen.getByText('1 weigh-in, 2026-12-01')).toBeInTheDocument()
  expect(screen.getByText('1 other record')).toBeInTheDocument()
})

test('deletes nothing until the word is typed, then everything but what other apps keep', async () => {
  await saveEntry(testEntry())
  savePreferredUnit('lbs')
  window.localStorage.setItem('anotherApp', 'stays')
  const container = await open()
  expect(await axe(container)).toHaveNoViolations()
  expect(screen.getByText("You haven't made a backup on this phone.")).toBeInTheDocument()

  await press('Delete everything')
  expect(screen.getByText('Type "delete" first.')).toBeInTheDocument()
  expect(await listAllEntries()).toHaveLength(1)

  await press('Save a backup first')
  expect(await screen.findByText(/^Backup made/)).toBeInTheDocument()
  expect(vi.mocked(downloadText)).toHaveBeenCalledOnce()
  expect(readLastBackup()).not.toBeNull()

  await userEvent.type(screen.getByRole('textbox'), 'Delete')
  await press('Delete everything')
  await vi.waitFor(() => { expect(onDeleted).toHaveBeenCalledOnce() })
  expect(await listAllEntries()).toEqual([])
  expect(Object.keys(window.localStorage)).toEqual(['anotherApp'])
})

test('Cancel keeps everything, and a failure says so', async () => {
  await saveEntry(testEntry())
  await open()
  await press('Cancel')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await press('Delete all my data')
  await userEvent.type(screen.getByRole('textbox'), 'delete')
  const working = indexedDB
  vi.stubGlobal('indexedDB', { deleteDatabase: () => { throw new Error('no') } })
  await press('Delete everything')
  expect(await screen.findByText("Couldn't delete everything. Try again.")).toBeInTheDocument()
  expect(onDeleted).not.toHaveBeenCalled()
  vi.stubGlobal('indexedDB', working)
  expect(await listAllEntries()).toHaveLength(1)
})

test("a tab left open can't write into the data that starts over", async () => {
  await saveEntry(testEntry())
  const oldTab = await openStore()
  await deleteAllData()
  const edit = { table: 'workouts', put: { _id: crypto.randomUUID() } }
  await expect(oldTab.save([edit])).rejects.toThrow('was deleted')
  await saveEntry(testEntry({ reps: 7 }))
  await expect(oldTab.save([edit])).rejects.toThrow('was deleted')
  expect((await openStore()).read('workouts')).toHaveLength(1)
})
