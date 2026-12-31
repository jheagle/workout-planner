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
import { saveEntry } from '../data/entries/saveEntry'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { userStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { testShared } from '../test/testShared'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const [bench, pullUps] = testShared.exercises.map(({ _id }) => _id)
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
/** Until the next tap on the same exercise counts: a double tap is one set. */
const afterTap = () => new Promise(resolve => { setTimeout(resolve, 520) })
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

test("today's planned day is ticked off, one in one go and one changed, and survives closing the app", async () => {
  await savePlan(localDate())
  const { container, unmount } = render(<App />)
  expect(await screen.findByRole('heading', { name: 'Planned for today' })).toBeInTheDocument()
  await press('Do this workout')
  expect(within(await list()).getByText('6 sets to go.')).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([])
  expect(await axe(container)).toHaveNoViolations()

  await press('All 3 sets done: Bench Press')
  expect(await within(await list()).findByText('3 sets to go.')).toBeInTheDocument()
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
  expect(within(form).getAllByRole('textbox').map(field => (field as HTMLInputElement).value)).toEqual(['', '1', '8'])
  await press('Less: Reps')
  await press('More: Sets')
  await press('More: Sets')
  await press('Save')
  expect(await screen.findByRole('dialog', { name: 'Well done!' })).toHaveTextContent('Today: 2 exercises, 6 sets')
  expect((await listAllEntries()).slice(1)).toMatchObject([{ exercise_id: pullUps, sets: 3, reps: 7 }])
  // Finished is closed: now, and when the app is opened again later
  const isClosed = () => {
    expect(screen.queryByRole('region', { name: 'Planned workout' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Planned for today' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
  }
  isClosed()
  await press('Thanks!')
  isClosed()
  cleanup()
  render(<App />)
  expect(await screen.findByRole('button', { name: /^Remove Pull-ups/ })).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  isClosed()
})

test('a last set tapped by mistake can be taken back from the Plan screen, and then the workout is finished again', async () => {
  await savePlan(localDate())
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Do this workout' }))
  await list()
  await press('All 3 sets done: Bench Press')
  await within(await list()).findByText('3 sets to go.')
  await press('All 3 sets done: Pull-ups')
  await userEvent.click(await screen.findByRole('button', { name: 'Thanks!' }))
  const reopen = async () => {
    window.location.hash = 'plan'
    await userEvent.click(await screen.findByRole('button', { name: `Do this workout: ${localDate()}` }))
    await within(await list()).findByText('All done!')
  }
  await reopen()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await afterTap()
  await press('Undo set 3: Pull-ups')
  await within(await list()).findByText('1 set to go.')
  await afterTap()
  await press('Set 3 done: Pull-ups')
  await userEvent.click(await screen.findByRole('button', { name: 'Thanks!' }))
  expect(screen.queryByRole('region', { name: 'Planned workout' })).not.toBeInTheDocument()
  // Only looking at it again doesn't make it unfinished
  await reopen()
  await press('Close this workout')
  expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
})

test('one more set after the last one: the list opens again, and closing it is the end', async () => {
  await savePlan(localDate())
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Do this workout' }))
  await list()
  await press('All 3 sets done: Bench Press')
  await within(await list()).findByText('3 sets to go.')
  await press('All 3 sets done: Pull-ups')
  const dialog = await screen.findByRole('dialog')
  expect(within(dialog).getAllByRole('button').map(button => button.textContent)).toEqual(['Thanks!', 'One more set'])
  expect(await axe(dialog)).toHaveNoViolations()
  await press('One more set')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await within(await list()).findByText('All done!')

  await press('Add a line: Pull-ups')
  const form = within(await list()).getByRole('form', { name: 'Log Pull-ups' })
  await press('Less: Reps')
  await userEvent.click(within(form).getByRole('button', { name: 'Save' }))
  await vi.waitFor(async () => { expect((await listAllEntries()).at(-1)).toMatchObject({ exercise_id: pullUps, sets: 1, reps: 7 }) })
  // It doesn't celebrate again on its own
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await press('Close this workout')
  expect(screen.queryByRole('region', { name: 'Planned workout' })).not.toBeInTheDocument()
  // Finished without a planned day open: nothing to go back to
  await press('Finish workout')
  expect(within(await screen.findByRole('dialog')).getAllByRole('button').map(button => button.textContent)).toEqual(['Thanks!'])
})

test("finishing early is finishing too: the rest of today's plan isn't offered again", async () => {
  await savePlan(localDate())
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Do this workout' }))
  await list()
  await press('All 3 sets done: Bench Press')
  await within(await list()).findByText('3 sets to go.')
  await press('Pause this workout')
  expect(await screen.findByRole('heading', { name: 'Planned for today' })).toBeInTheDocument()
  await press('Finish workout')
  await press('Thanks!')
  expect(screen.queryByRole('heading', { name: 'Planned for today' })).not.toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
})

test('another day can be done today, from the Plan screen', async () => {
  const day = addDays(localDate(), 2)
  await savePlan(day)
  window.history.replaceState(null, '', '/#plan')
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: `Do this workout: ${day}` }))
  expect(await list()).toHaveTextContent(day)
  expect(window.location.hash).toBe('#today')
  await press('All 3 sets done: Pull-ups')
  await within(await list()).findByText('3 sets to go.')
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

  // Never done before: one set of the plan's reps, and no weight, since the planned one is for another exercise
  await pick('Push-ups')
  const values = () => form.getAllByRole('textbox').map(field => (field as HTMLInputElement).value)
  expect(values()).toEqual(['', '1', '5'])
  await pick('Bench Press (planned)')
  expect(values()).toEqual(['145', '1', '5'])
  await pick('Push-ups')
  await userEvent.click(form.getByRole('radio', { name: '2' }))
  await press('Save')

  // The next set is of the same one
  expect(await within(await list()).findByText('Instead: Push-ups')).toBeInTheDocument()
  await press('Set 2 done: Bench Press')
  await within(await list()).findByText('4 sets to go.')
  await afterTap()
  await press('Set 3 done: Bench Press')
  expect(await within(await list()).findByText('✓ Logged: Push-ups')).toBeInTheDocument()
  expect(within(await list()).getByText('3 sets to go.')).toBeInTheDocument()
  // How many more were possible was only said of the first
  const [first, others, ...rest] = await listAllEntries()
  expect(first).toMatchObject({ exercise_id: pushUps._id, instead_of: bench, sets: 1, reps: 5, rir: 2, weight: null })
  expect(others).toMatchObject({ exercise_id: pushUps._id, instead_of: bench, sets: 2, reps: 5, weight: null })
  expect(others).not.toHaveProperty('rir')
  expect(rest).toEqual([])
  // One more line is for the same one again
  await press('Add a line: Bench Press')
  expect(within(await list()).getByRole('combobox', { name: 'Exercise' })).toHaveDisplayValue('Push-ups')
})

const sets = async () => within((await screen.findByRole('button', { name: /^Set \d done: Bench Press/ })).closest('li') as HTMLElement)
  .getAllByRole('listitem').map(({ textContent }) => textContent)

test('one set at a time: the same ones are one line, a changed one is its own, and the last tap can be taken back', async () => {
  await savePlan(localDate())
  const { container, unmount } = render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Do this workout' }))
  expect(await sets()).toEqual(['Set 15 reps at 145 lbs', 'Set 25 reps at 145 lbs', 'Set 35 reps at 145 lbs'])
  expect(screen.queryByRole('button', { name: /^Undo/ })).not.toBeInTheDocument()
  // A double tap is one set
  await userEvent.dblClick(screen.getByRole('button', { name: 'Set 1 done: Bench Press' }))
  expect(await within(await list()).findByText('5 sets to go.')).toBeInTheDocument()
  expect(await sets()).toEqual(['✓Set 15 reps at 145 lbsdone', 'Set 25 reps at 145 lbs', 'Set 35 reps at 145 lbs'])
  expect(screen.getByRole('timer')).toBeInTheDocument()
  expect(screen.getByText('Next: set 2 of 3, Bench Press')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()

  await afterTap()
  await press('Set 2 done: Bench Press')
  await within(await list()).findByText('4 sets to go.')
  expect(await listAllEntries()).toMatchObject([{ exercise_id: bench, sets: 2, reps: 5 }])
  await afterTap()
  await press('Undo set 2: Bench Press')
  await within(await list()).findByText('5 sets to go.')
  expect(screen.queryByRole('timer')).not.toBeInTheDocument()
  expect(await listAllEntries()).toMatchObject([{ exercise_id: bench, sets: 1, reps: 5 }])
  await afterTap()
  await press('Undo set 1: Bench Press')
  await within(await list()).findByText('6 sets to go.')
  expect(await listAllEntries()).toEqual([])

  // Fewer reps: the next one starts from those
  await press('Change: Bench Press')
  await press('Less: Reps')
  await press('Save')
  await within(await list()).findByText('5 sets to go.')
  expect(await sets()).toEqual(['✓Set 14 reps at 145 lbsdone', 'Set 24 reps at 145 lbs', 'Set 34 reps at 145 lbs'])

  // Still going after the app was closed
  unmount()
  render(<App />)
  expect(await sets()).toHaveLength(3)
  expect(await screen.findByText('Next: set 2 of 3, Bench Press')).toBeInTheDocument()
})

test('after each set it asks for the reps in reserve, also after the last one, which closes the workout', async () => {
  await savePlan(localDate())
  const { container } = render(<App />)
  await screen.findByRole('heading', { name: 'Planned for today' })
  await press('Do this workout')
  const rate = async (question: string, answer: string): Promise<void> => {
    const radio = within(await screen.findByRole('group', { name: question })).getByRole('radio', { name: answer })
    await userEvent.click(radio)
    await vi.waitFor(() => { expect(within(screen.getByRole('group', { name: question })).getByRole('radio', { name: answer })).toBeChecked() })
  }
  const benchSets = async () => (await listAllEntries()).filter(({ exercise_id }) => exercise_id === bench).map(({ sets, reps, rir }) => [sets, reps, rir])
  const ask = (set: number) => `Set ${String(set)}: how many more reps could you have done?`
  await list()
  expect(screen.queryByRole('group', { name: ask(1) })).not.toBeInTheDocument()

  await press('Set 1 done: Bench Press')
  await rate(ask(1), '1')
  expect(within(await list()).getByText('5 reps at 145 lbs · 1 rep in reserve')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await afterTap()
  await press('Set 2 done: Bench Press')
  // It starts at not sure again, and is about this set only
  expect(within(await screen.findByRole('group', { name: ask(2) })).getByRole('radio', { name: 'Not sure' })).toBeChecked()
  expect(await benchSets()).toEqual([[1, 5, 1], [1, 5, undefined]])
  // The same as the one before is one line again, and another answer takes it apart
  await rate(ask(2), '1')
  expect(await benchSets()).toEqual([[2, 5, 1]])
  await rate(ask(2), '2')
  expect(await benchSets()).toEqual([[1, 5, 1], [1, 5, 2]])
  await rate(ask(2), '1')
  await afterTap()
  await press('Set 3 done: Bench Press')
  await rate(ask(3), '0')
  expect(await benchSets()).toEqual([[2, 5, 1], [1, 5, 0]])
  expect(within(await list()).getByText('3 sets to go.')).toBeInTheDocument()

  await press('All 3 sets done: Pull-ups')
  const dialog = await screen.findByRole('dialog', { name: 'Well done!' })
  expect(dialog).toHaveTextContent('Today: 2 exercises, 6 sets')
  expect(await axe(dialog)).toHaveNoViolations()
  await rate('Pull-ups, last set: how many more reps could you have done?', '4+')
  expect(dialog).toHaveTextContent('Today: 2 exercises, 6 sets')
  expect((await listAllEntries()).filter(({ exercise_id }) => exercise_id === pullUps)).toMatchObject([{ sets: 2, reps: 8 }, { sets: 1, reps: 8, rir: 4 }])
})

test('a set with an answer can be taken back, and not sure takes the answer back', async () => {
  await savePlan(localDate())
  render(<App />)
  await screen.findByRole('heading', { name: 'Planned for today' })
  await press('Do this workout')
  await list()
  await press('Set 1 done: Bench Press')
  await userEvent.click(await screen.findByRole('radio', { name: '0' }))
  await vi.waitFor(async () => { expect(await listAllEntries()).toMatchObject([{ sets: 1, rir: 0 }]) })
  await userEvent.click(screen.getByRole('radio', { name: 'Not sure' }))
  await vi.waitFor(async () => { expect((await listAllEntries())[0]).not.toHaveProperty('rir') })
  await afterTap()
  await press('Undo set 1: Bench Press')
  await vi.waitFor(() => { expect(screen.queryByRole('radio', { name: '0' })).not.toBeInTheDocument() })
  expect(await listAllEntries()).toEqual([])
})

test('out of order, the exercise that is going stays the next one until its sets are done', async () => {
  await savePlan(localDate())
  render(<App />)
  await userEvent.click(await screen.findByRole('button', { name: 'Do this workout' }))
  await list()
  await press('Set 1 done: Bench Press')
  expect(await screen.findByText('Next: set 2 of 3, Bench Press')).toBeInTheDocument()
  await press('Set 1 done: Pull-ups')
  expect(await screen.findByText('Next: set 2 of 3, Pull-ups')).toBeInTheDocument()
  await afterTap()
  await press('Set 2 done: Pull-ups')
  await screen.findByText('Next: set 3 of 3, Pull-ups')
  await afterTap()
  await press('Set 3 done: Pull-ups')
  expect(await screen.findByText('Next: set 2 of 3, Bench Press')).toBeInTheDocument()
})

/** A workout a week ago: the bench press with a heavier last set, then pull-ups. */
const savePast = async (): Promise<string> => {
  const date = addDays(localDate(), -7)
  const line = { date, type: 'strength', weight: { amount: 135, unit: 'lbs' } } as const
  await saveEntry({ ...line, exercise_id: bench as Row['_id'], sets: 2, reps: 8, rir: 2 })
  await saveEntry({ ...line, exercise_id: bench as Row['_id'], sets: 1, reps: 5, weight: { amount: 155, unit: 'lbs' } })
  await saveEntry({ ...line, exercise_id: pullUps as Row['_id'], sets: 1, reps: 10, weight: null })
  return date
}
const again = () => screen.findByRole('region', { name: 'Workout to do again' })

test('without a plan, Today offers the last workout again, each set like the same one of last time', async () => {
  const date = await savePast()
  const { container, unmount } = render(<App />)
  expect(await screen.findByRole('heading', { name: 'Your last workout' })).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.click(within(screen.getByLabelText('Today')).getByRole('button', { name: 'Do this again' }))
  expect(await again()).toHaveTextContent(date)
  expect(screen.queryByRole('heading', { name: 'Your last workout' })).not.toBeInTheDocument()
  expect(await sets()).toEqual(['Set 18 reps at 135 lbs', 'Set 28 reps at 135 lbs', 'Set 35 reps at 155 lbs'])
  expect(await axe(container)).toHaveNoViolations()

  await press('Set 1 done: Bench Press')
  await within(await again()).findByText('3 sets to go.')
  // Still going after the app was closed
  unmount()
  render(<App />)
  await again()
  await press('Set 2 done: Bench Press')
  await within(await again()).findByText('2 sets to go.')
  await afterTap()
  await press('Set 3 done: Bench Press')
  await within(await again()).findByText('1 set to go.')
  await press('Change: Pull-ups')
  expect(within(await again()).getByRole('combobox', { name: 'Exercise' })).toHaveDisplayValue('Pull-ups (from last time)')
  await press('Save')
  expect(await screen.findByRole('dialog', { name: 'Well done!' })).toHaveTextContent('Today: 2 exercises, 4 sets')
  const today = (await listAllEntries()).filter(entry => entry.date === localDate())
  expect(today).toMatchObject([
    { exercise_id: bench, sets: 2, reps: 8, weight: { amount: 135 } }, { exercise_id: bench, sets: 1, reps: 5, weight: { amount: 155 } },
    { exercise_id: pullUps, sets: 1, reps: 10, weight: null }
  ])
  expect(today.some(entry => 'rir' in entry)).toBe(false)
})

test('a past workout in Progress can be done again, all of an exercise in one tap, also with a plan for today', async () => {
  const date = await savePast()
  await savePlan(localDate())
  render(<App />)
  expect(await screen.findByRole('heading', { name: 'Planned for today' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Your last workout' })).not.toBeInTheDocument()
  window.location.hash = 'progress'
  await userEvent.click(await screen.findByText('Past workouts'))
  await userEvent.click(screen.getByRole('button', { name: new RegExp(`^Do this again: .*${date}$`) }))
  expect(window.location.hash).toBe('#today')
  await again()
  await press('All 3 sets done: Bench Press')
  await within(await again()).findByText('1 set to go.')
  expect((await listAllEntries()).filter(entry => entry.date === localDate())).toMatchObject([{ sets: 2, reps: 8 }, { sets: 1, reps: 5 }])
  // Pausing it brings the plan back
  await press('Pause this workout')
  expect(await screen.findByRole('heading', { name: 'Planned for today' })).toBeInTheDocument()
})
