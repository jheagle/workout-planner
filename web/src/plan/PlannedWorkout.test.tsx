import { cleanup, render, screen, within, waitFor } from '@testing-library/react'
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
  expect(await screen.findByRole('heading', { name: 'Planned for today' })).toBeInTheDocument()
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
  // Right there in the list, with that exercise picked
  const form = within(await list()).getByRole('form', { name: 'Log Pull-ups' })
  expect(form).toHaveFocus()
  expect(within(form).getByRole('combobox', { name: 'Exercise' })).toHaveDisplayValue('Pull-ups (planned)')
  expect(await axe(form)).toHaveNoViolations()
  await press('Less: Reps')
  await press('Save')
  expect(await within(await list()).findByText('All done!')).toBeInTheDocument()
  expect(await screen.findByRole('dialog', { name: 'Well done!' })).toHaveTextContent('Today: 2 exercises, 6 sets')
  // The line is saved a moment before the form closes and the focus goes back
  await waitFor(() => { expect(screen.getByRole('button', { name: 'Add a line: Pull-ups' })).toHaveFocus() })
  expect(screen.queryByRole('form', { name: 'Log Pull-ups' })).not.toBeInTheDocument()
  await press('Thanks!')
  // A last set with fewer reps is a line of its own
  await press('Add a line: Pull-ups')
  await press('Save')
  await vi.waitFor(async () => { expect(await listAllEntries()).toHaveLength(3) })
  // Once is enough
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect((await listAllEntries()).slice(1)).toMatchObject([{ exercise_id: pullUps, sets: 3, reps: 7 }, { exercise_id: pullUps, sets: 3, reps: 8 }])
  cleanup()
  // Opening the app again with everything done isn't finishing it
  render(<App />)
  expect(await within(await list()).findByText('All done!')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await press('Close this workout')
  expect(screen.queryByRole('region', { name: 'Planned workout' })).not.toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Planned for today' })).not.toBeInTheDocument()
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
  expect(await screen.findByRole('heading', { name: 'Log your first exercise' })).toBeInTheDocument()
  expect(screen.queryByText(/^Planned for today/)).not.toBeInTheDocument()
})

test('another exercise can be done instead, similar ones first, and the planned one counts as done', async () => {
  const pushUps = { _id: crypto.randomUUID(), name: 'Push-ups' }
  const [benchWorks] = testShared.exerciseMuscle
  if (!benchWorks) throw new Error('testShared has no muscles')
  vi.mocked(fetchSharedData).mockResolvedValue({
    ...testShared,
    exercises: [...testShared.exercises, pushUps],
    exerciseMuscle: [benchWorks, { ...benchWorks, _id: crypto.randomUUID(), exercise_id: pushUps._id }]
  })
  await savePlan(localDate())
  const { container } = render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Do this workout' }))
  await list()
  await press('Change: Bench Press')
  const form = within(within(await list()).getByRole('form', { name: 'Log Bench Press' }))
  const picker = form.getByRole('combobox', { name: 'Exercise' })
  const pick = async (name: string) => {
    await userEvent.click(picker)
    await userEvent.click(form.getByRole('option', { name }))
  }
  const group = (name: string) => within(form.getByRole('group', { name })).getAllByRole('option').map(({ textContent }) => textContent)
  await userEvent.click(picker)
  expect([group('Similar'), group('All the others')]).toEqual([['Push-ups'], ['Pull-ups']])
  expect(await axe(container)).toHaveNoViolations()

  // Never done before: the plan's sets and reps, and no weight, since the planned one is for another exercise
  await pick('Push-ups')
  const values = () => form.getAllByRole('textbox').map(field => (field as HTMLInputElement).value)
  expect(values()).toEqual(['', '3', '5'])
  await pick('Bench Press (planned)')
  expect(values()).toEqual(['145', '3', '5'])
  await pick('Push-ups')
  await press('Save')

  expect(await within(await list()).findByText('✓ Logged: Push-ups')).toBeInTheDocument()
  expect(within(await list()).getByText('1 to go.')).toBeInTheDocument()
  const [entry] = await listAllEntries()
  expect(entry).toMatchObject({ exercise_id: pushUps._id, instead_of: bench, sets: 3, reps: 5, weight: null })
  // One more line is for the same one again
  await press('Add a line: Bench Press')
  expect(within(await list()).getByRole('combobox', { name: 'Exercise' })).toHaveDisplayValue('Push-ups')
})
