import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { addDays } from '../../../core/src/dates/addDays'
import { localDate } from '../../../core/src/dates/localDate'
import type { Row } from '../../../core/src/changes/types'
import App from '../App'
import { listAllEntries } from '../data/entries/listAllEntries'
import { removeEntry } from '../data/entries/removeEntry'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { userStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { testShared } from '../test/testShared'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const [bench, pullUps] = testShared.exercises.map(({ _id }) => _id)
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const list = () => screen.findByRole('region', { name: 'Planned workout' })
/** Save a plan with one day: the bench press and pull-ups. */
const savePlan = async (date: string): Promise<void> => {
  const plan_id = crypto.randomUUID()
  const day = { plan_id, date, week: 3, kind: 'build', sets: 3 }
  await (await userStore()).save([
    { table: 'plans', put: { _id: plan_id, created: '2026-12-08', status: 'active' } as Row },
    { table: 'planned_workouts', put: { _id: crypto.randomUUID(), ...day, exercise_id: bench, reps: 5, weight: '145', unit: 'lbs', order: 1 } as Row },
    { table: 'planned_workouts', put: { _id: crypto.randomUUID(), ...day, exercise_id: pullUps, reps: 8, order: 2 } as Row }
  ])
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
  window.localStorage.clear()
  window.localStorage.setItem('workoutPlanner.introSeen', 'yes')
  savePreferredUnit('lbs')
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

test("today's planned day is ticked off, one as planned and one changed, and survives closing the app", async () => {
  await savePlan(localDate())
  const { container, unmount } = render(<App />)
  expect(await screen.findByText('Planned for today: 2 exercises.')).toBeInTheDocument()
  await press('Do this workout')
  expect(within(await list()).getByText('2 to go.')).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([])
  expect(await axe(container)).toHaveNoViolations()

  await press('Done as planned: Bench Press')
  expect(await within(await list()).findByText('1 to go.')).toBeInTheDocument()
  expect(await listAllEntries()).toMatchObject([{ exercise_id: bench, date: localDate(), sets: 3, reps: 5, weight: { amount: 145, unit: 'lbs' } }])

  unmount()
  render(<App />)
  expect(within(await list()).getByText('✓ Logged')).toBeInTheDocument()
  await press('Change: Pull-ups')
  // Right there in the list, and only for that exercise
  const form = within(await list()).getByRole('form', { name: 'Log Pull-ups' })
  expect(form).toHaveFocus()
  expect(within(form).queryByRole('combobox')).not.toBeInTheDocument()
  expect(await axe(form)).toHaveNoViolations()
  await press('Less: Reps')
  await press('Save')
  expect(await within(await list()).findByText('All done!')).toBeInTheDocument()
  expect(screen.queryByRole('form', { name: 'Log Pull-ups' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Add a line: Pull-ups' })).toHaveFocus()
  // A last set with fewer reps is a line of its own
  await press('Add a line: Pull-ups')
  await press('Save')
  await vi.waitFor(async () => { expect(await listAllEntries()).toHaveLength(3) })
  expect((await listAllEntries()).slice(1)).toMatchObject([{ exercise_id: pullUps, sets: 3, reps: 7 }, { exercise_id: pullUps, sets: 3, reps: 8 }])
  await press('Close the plan')
  expect(screen.queryByRole('region', { name: 'Planned workout' })).not.toBeInTheDocument()
})

test('another day can be done today, from the Plan screen', async () => {
  const day = addDays(localDate(), 2)
  await savePlan(day)
  window.history.replaceState(null, '', '/#plan')
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: `Do this workout: ${day}` }))
  expect(await list()).toHaveTextContent(day)
  expect(window.location.hash).toBe('#today')
  await press('Done as planned: Pull-ups')
  await within(await list()).findByText('1 to go.')
  const [entry] = await listAllEntries()
  expect(entry).toMatchObject({ date: localDate(), weight: null })
  if (entry) await removeEntry(entry._id)
})

test('nothing planned shows nothing', async () => {
  render(<App />)
  expect(await screen.findByText('Nothing logged today yet.')).toBeInTheDocument()
  expect(screen.queryByText(/^Planned for today/)).not.toBeInTheDocument()
})
