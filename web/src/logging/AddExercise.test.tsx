import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { listAllEntries } from '../data/entries/listAllEntries'
import { listOwnExercises } from '../data/exercises/listOwnExercises'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { testRest } from '../test/testRest'
import { testShared } from '../test/testShared'
import WorkoutGroups from './WorkoutGroups'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
})
afterEach(cleanup)

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const picker = () => screen.findByRole('combobox', { name: 'Exercise' })
const field = () => screen.getByRole('textbox', { name: 'Name of the exercise' })
const open = async () => {
  const view = render(<WorkoutGroups onStartDay={vi.fn()} rest={testRest()} />)
  await picker()
  await press('Add your own exercise')
  return view
}

test('a new exercise can be logged right away, and is in the list the next time', async () => {
  const { container, unmount } = await open()
  expect(field()).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.type(field(), ' Cable  row{Enter}')

  expect(await picker()).toHaveDisplayValue('Cable row')
  // On to its numbers, not in a field: the phone's keyboard would cover them
  await waitFor(() => { expect(screen.getByRole('group', { name: 'Cable row' })).toHaveFocus() })
  expect(screen.getByText('Added Cable row. You can pick its muscles in Settings.')).toBeInTheDocument()
  await userEvent.type(screen.getByRole('textbox', { name: 'Reps' }), '12')
  await press('Save')
  expect(await screen.findByRole('heading', { name: 'Cable row' })).toBeInTheDocument()
  const [own] = await listOwnExercises()
  expect(own).toMatchObject({ name: 'Cable row', custom: true })
  expect(await listAllEntries()).toMatchObject([{ exercise_id: own?._id, reps: 12 }])

  unmount()
  render(<WorkoutGroups onStartDay={vi.fn()} rest={testRest()} />)
  await userEvent.click(await picker())
  expect(within(screen.getByRole('listbox')).getAllByRole('option').map(({ textContent }) => textContent)).toEqual(['Bench Press', 'Cable row', 'Pull-ups'])
})

test('a name that is in the list picks that one, and adds nothing', async () => {
  await open()
  await userEvent.type(field(), 'pull-ups{Enter}')
  expect(await picker()).toHaveDisplayValue('Pull-ups')
  expect(screen.getByText('Pull-ups was in the list already.')).toBeInTheDocument()
  expect(await listOwnExercises()).toEqual([])
})

test('asks for a name, and cancelling goes back to the list', async () => {
  await open()
  await press('Add')
  expect(screen.getByText('Type a name for the exercise.')).toBeInTheDocument()
  await press('Cancel')
  expect(await picker()).toHaveDisplayValue('')
  expect(document.body).not.toHaveFocus()
  expect(await listOwnExercises()).toEqual([])
})

test('a save that fails says so and keeps the name', async () => {
  await open()
  const working = indexedDB
  vi.stubGlobal('indexedDB', { open: () => { throw new DOMException('No space left', 'QuotaExceededError') } })
  await userEvent.type(field(), 'Cable row{Enter}')
  expect(await screen.findByText(/^Couldn't save it on this phone/)).toBeInTheDocument()
  expect(field()).toHaveValue('Cable row')
  vi.stubGlobal('indexedDB', working)
  await press('Add')
  expect(await picker()).toHaveDisplayValue('Cable row')
})
