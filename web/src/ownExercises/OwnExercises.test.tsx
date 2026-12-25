import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { saveEntry } from '../data/entries/saveEntry'
import { listOwnExercises } from '../data/exercises/listOwnExercises'
import { removeExercise } from '../data/exercises/removeExercise'
import { saveExercise } from '../data/exercises/saveExercise'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { userStore } from '../data/store/userStore'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'
import OwnExercises from './OwnExercises'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const ARMS = '77777777-7777-4777-8777-777777777777'
const TRICEPS = '88888888-8888-4888-8888-888888888888'
const chest = testShared.muscles[0]?._id
const onChanged = vi.fn()

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  onChanged.mockClear()
  vi.mocked(fetchSharedData).mockResolvedValue({
    ...testShared,
    muscles: [...testShared.muscles, { _id: ARMS, key: 'arms', name: 'Arms' }, { _id: TRICEPS, key: 'triceps', name: 'Triceps', parent_id: ARMS }]
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const nameField = () => screen.getByRole('textbox', { name: 'Name of the exercise' })
const open = async (name: string) => {
  const view = render(<OwnExercises version={0} onChanged={onChanged} />)
  await userEvent.click(await screen.findByRole('button', { name: `Change ${name}` }))
  return view
}

test('nothing is there without exercises of your own', async () => {
  const { container } = render(<OwnExercises version={0} onChanged={onChanged} />)
  await waitFor(() => { expect(fetchSharedData).toHaveBeenCalled() })
  await userStore()
  expect(container).toBeEmptyDOMElement()
})

test('rename one and pick its muscles, only from those that are counted', async () => {
  await saveExercise('Cabel fly')
  const { container } = await open('Cabel fly')
  expect(nameField()).toHaveFocus()
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  const main = screen.getByRole('combobox', { name: 'Main muscle' })
  expect([...main.querySelectorAll('option')].map(({ textContent }) => textContent)).toEqual(['Not picked', 'Arms: Triceps', 'Chest'])
  await userEvent.selectOptions(main, 'Chest')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Arms: Triceps' }))
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.clear(nameField())
  await userEvent.type(nameField(), 'Cable fly')
  await press('Save')

  expect(await screen.findByText('Saved Cable fly.')).toBeInTheDocument()
  expect(screen.getByText('Chest, Arms: Triceps')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Exercises you added' })).toHaveFocus()
  expect(await listOwnExercises()).toMatchObject([{ name: 'Cable fly', custom: true, muscles: [{ _id: chest, rank: 100 }, { _id: TRICEPS, rank: 50 }] }])
  expect(onChanged).toHaveBeenCalledOnce()

  // They're picked the next time too
  await press('Change Cable fly')
  expect(screen.getByRole('combobox', { name: 'Main muscle' })).toHaveDisplayValue('Chest')
  expect(screen.getByRole('checkbox', { name: 'Arms: Triceps' })).toBeChecked()
})

test('refuses a name another exercise has, and cancelling changes nothing', async () => {
  await saveExercise('Cable fly')
  await open('Cable fly')
  await userEvent.clear(nameField())
  await userEvent.type(nameField(), 'bench press{Enter}')
  expect(screen.getByText('There is already an exercise named Bench Press.')).toBeInTheDocument()
  await press('Cancel')
  expect(await listOwnExercises()).toMatchObject([{ name: 'Cable fly' }])
  expect(onChanged).not.toHaveBeenCalled()
})

test('remove one that nothing is logged with, after asking', async () => {
  await saveExercise('Cable fly')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  await open('Cable fly')
  await press('Remove this exercise')
  expect(await listOwnExercises()).toHaveLength(1)
  await press('Remove this exercise')
  expect(await screen.findByText('Removed Cable fly.')).toBeInTheDocument()
  expect(confirm).toHaveBeenCalledTimes(2)
  expect(await listOwnExercises()).toEqual([])
})

test('one with something logged or planned says why it stays', async () => {
  const logged = await saveExercise('Cable fly')
  await saveEntry(testEntry({ exercise_id: logged._id }))
  const planned = await saveExercise('Dips')
  await (await userStore()).save([{ table: 'planned_workouts', put: { _id: crypto.randomUUID(), exercise_id: planned._id } as never }])
  await open('Cable fly')
  expect(screen.getByText(/you have workouts logged with it/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Remove this exercise' })).not.toBeInTheDocument()
  await press('Change Dips')
  expect(screen.getByText(/it's in a planned workout/)).toBeInTheDocument()
  await expect(removeExercise(logged._id)).rejects.toThrow('is logged')
  expect(await listOwnExercises()).toHaveLength(2)
})

test('a save that fails says so and keeps what was typed', async () => {
  await saveExercise('Cable fly')
  await open('Cable fly')
  const working = indexedDB
  vi.stubGlobal('indexedDB', { open: () => { throw new DOMException('No space left', 'QuotaExceededError') } })
  await userEvent.type(nameField(), ' low{Enter}')
  expect(await screen.findByText("Couldn't save it on this phone. Try again.")).toBeInTheDocument()
  expect(nameField()).toHaveValue('Cable fly low')
  vi.stubGlobal('indexedDB', working)
  await press('Save')
  expect(await screen.findByText('Saved Cable fly low.')).toBeInTheDocument()
})
