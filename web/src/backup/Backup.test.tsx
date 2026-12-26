import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { localDate } from '../../../core/src/dates/localDate'
import { listAllEntries } from '../data/entries/listAllEntries'
import { removeEntry } from '../data/entries/removeEntry'
import { saveEntry } from '../data/entries/saveEntry'
import { updateEntry } from '../data/entries/updateEntry'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { forgetStore } from '../data/store/userStore'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'
import Backup from './Backup'
import { downloadText } from './downloadText'

vi.mock('./downloadText', () => ({ downloadText: vi.fn() }))
vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const newPhone = () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  forgetStore()
}
beforeEach(() => {
  newPhone()
  window.localStorage.clear()
  vi.mocked(downloadText).mockClear()
  onRestored.mockClear()
})
afterEach(cleanup)

const onRestored = vi.fn()
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const pick = (text: string) => userEvent.upload(screen.getByLabelText(/^Put back a backup/), new File([text], 'backup.json', { type: 'application/json' }))
const lastFile = () => vi.mocked(downloadText).mock.lastCall ?? ['', '', '']

test('a backup put back on an empty phone gives the same workouts', async () => {
  const saved = [await saveEntry(testEntry()), await saveEntry(testEntry({ reps: 8, weight: null }))]
  const { container } = render(<Backup onRestored={onRestored} />)
  expect(screen.getByText('Time to make one.')).toBeInTheDocument()
  await press('Save a backup')
  expect(await screen.findByText(/^Backup made/)).toBeInTheDocument()
  expect(screen.getByText(new RegExp(`Last backup: ${localDate()}`))).toBeInTheDocument()
  expect(screen.queryByText('Time to make one.')).not.toBeInTheDocument()
  const [name, , text] = lastFile()
  expect(name).toBe(`workouts-backup-${localDate()}.json`)
  newPhone()
  await pick(text)
  expect(await screen.findByText(/^Put back 2 entries/)).toBeInTheDocument()
  forgetStore()
  expect(await listAllEntries()).toEqual(saved)
  await pick(text)
  expect(await screen.findByText('Nothing to put back: everything in this file (2) is here already.')).toBeInTheDocument()
  expect(onRestored).toHaveBeenCalledOnce()
  expect(await axe(container)).toHaveNoViolations()
})

test('an old backup brings back what was removed, and leaves newer changes alone', async () => {
  const [changed, removed] = [await saveEntry(testEntry()), await saveEntry(testEntry({ reps: 8 }))]
  render(<Backup onRestored={onRestored} />)
  await press('Save a backup')
  await screen.findByText(/^Backup made/)
  const now = await updateEntry(changed._id, testEntry({ reps: 12 }))
  await removeEntry(removed._id)
  await pick(lastFile()[2])
  expect(await screen.findByText(/^Put back 1 entry\./)).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([now, removed])
})

test('any file can be picked, since a phone may not know that a backup is JSON', () => {
  render(<Backup onRestored={onRestored} />)
  expect(screen.getByLabelText(/^Put back a backup/)).not.toHaveAttribute('accept')
})

test('a file that is no backup changes nothing and says why', async () => {
  const saved = await saveEntry(testEntry())
  render(<Backup onRestored={onRestored} />)
  await pick('hello')
  expect(await screen.findByText("Nothing was changed. backup.json, 5 bytes: This isn't a backup, or part of it is missing.")).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([saved])
})

test('the spreadsheet has the exercise names', async () => {
  const { exercise_id } = await saveEntry(testEntry())
  vi.mocked(fetchSharedData).mockResolvedValue({ ...testShared, exercises: [{ _id: exercise_id, name: 'Bench Press' }] })
  render(<Backup onRestored={onRestored} />)
  await press('Save as a spreadsheet (CSV)')
  expect(await screen.findByText(/^Spreadsheet made/)).toBeInTheDocument()
  expect(lastFile()[2]).toContain('2026-12-19,strength,Bench Press,3,10,,50,lbs,,')
  // Without this mark, Excel reads the names as another alphabet
  expect(lastFile()[2]).toMatch(/^\uFEFFdate,/)
})
