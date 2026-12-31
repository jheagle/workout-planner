import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { localDate } from '../../../core/src/dates/localDate'
import type { LoggingExercise } from '../../../core/src/logging/types'
import { listAllEntries } from '../data/entries/listAllEntries'
import { saveEntry } from '../data/entries/saveEntry'
import { readLoggingExercises } from '../data/exercises/readLoggingExercises'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import { testEntry } from '../test/testEntry'
import { testRest } from '../test/testRest'
import WorkoutGroups from './WorkoutGroups'

vi.mock('../data/exercises/readLoggingExercises', () => ({ readLoggingExercises: vi.fn() }))

vi.mock('../data/exercises/readExerciseFilters', () => ({ readExerciseFilters: vi.fn(() => Promise.resolve({ muscles: [], equipment: [] })) }))

vi.mock('../data/plan/readPlannedDays', () => ({ readPlannedDays: vi.fn(() => Promise.resolve([])) }))

const BENCH = testEntry().exercise_id
const exercises: LoggingExercise[] = [
  { _id: BENCH, name: 'Bench Press', lastSession: { date: '2026-12-19', lines: [{ sets: 1, reps: 10, weight: { amount: 135, unit: 'lbs' } }, { sets: 3, reps: 5, weight: { amount: 185, unit: 'lbs' } }] } },
  { _id: '22222222-2222-4222-8222-222222222222', name: 'Plank', lastSession: { date: '2026-12-18', lines: [{ sets: 2, seconds: 45, weight: null }] } },
  { _id: '33333333-3333-4333-8333-333333333333', name: 'Snatch' }
]

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.removeItem('workoutPlanner.finishedDay')
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-US')
  vi.mocked(readLoggingExercises).mockResolvedValue(exercises)
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const field = (name: RegExp) => screen.getByRole('textbox', { name })
const numbers = () => [/^Weight/, /^Sets/, /^(Reps|Seconds)/].map(name => (field(name) as HTMLInputElement).value)
const press = (user: ReturnType<typeof userEvent.setup>, name: string) => user.click(screen.getByRole('button', { name }))
const open = async (exercise?: string) => {
  const user = userEvent.setup()
  const { container } = render(<WorkoutGroups onStart={vi.fn()} rest={testRest()} />)
  await user.click(await screen.findByRole('combobox', { name: 'Exercise' }))
  if (exercise) await user.click(screen.getByRole('option', { name: exercise }))
  else await user.keyboard('{Escape}')
  return { user, container }
}

test("starts from last time's numbers, closes after Save, and brings the same numbers back for another set", async () => {
  const { user, container } = await open('Bench Press')
  expect(screen.getByText('Last time, 2026-12-19: 1 x 10 at 135 lbs, 3 x 5 at 185 lbs')).toBeInTheDocument()
  expect(numbers()).toEqual(['135', '1', '10'])
  await press(user, 'Save')
  expect(await screen.findByText('Saved: Bench Press, 1 x 10 at 135 lbs')).toBeInTheDocument()
  // The form is closed, with the message in view of a screen reader and the keyboard
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Exercise' })).toHaveValue('')
  expect(await axe(container)).toHaveNoViolations()
  await press(user, 'Add another set')
  expect(numbers()).toEqual(['135', '1', '10'])
  expect(screen.queryByText(/^Saved:/)).not.toBeInTheDocument()
  await press(user, 'More: Weight in lbs, empty for bodyweight')
  await press(user, 'Less: Reps')
  await press(user, 'Save')
  expect(await screen.findByText('Saved: Bench Press, 1 x 9 at 140 lbs')).toBeInTheDocument()
  const lines = within(screen.getByRole('article')).getAllByRole('listitem').map(item => item.firstChild?.textContent)
  expect(lines).toEqual(['1 x 10 at 135 lbs', '1 x 9 at 140 lbs'])
  expect(await listAllEntries()).toMatchObject([
    { exercise_id: BENCH, date: localDate(), type: 'strength', sets: 1, reps: 10, weight: { amount: 135, unit: 'lbs' } },
    { sets: 1, reps: 9, weight: { amount: 140, unit: 'lbs' } }
  ])
  expect(await axe(container)).toHaveNoViolations()
})

test('logs a timed hold, and bodyweight when the weight is empty', async () => {
  const { user } = await open('Plank')
  expect(numbers()).toEqual(['', '2', '45'])
  await press(user, 'More: Seconds')
  await press(user, 'Save')
  expect(await screen.findByText('Saved: Plank, 2 x 50 seconds')).toBeInTheDocument()
  expect(await listAllEntries()).toMatchObject([{ sets: 2, seconds: 50, weight: null }])
})

test('an exercise never done starts empty, and says what is missing', async () => {
  const { user } = await open('Snatch')
  expect(screen.getByText('No earlier session.')).toBeInTheDocument()
  expect(numbers()).toEqual(['', '1', ''])
  await press(user, 'Save')
  expect(screen.getByText('Reps should be a whole number, 1 or more.')).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([])
  await user.click(screen.getByRole('radio', { name: /^kg/ }))
  await user.type(field(/^Weight/), '42,5')
  await user.type(field(/^Reps/), '3{Enter}')
  expect(await screen.findByText('Saved: Snatch, 1 x 3 at 93.7 lbs (42.5 kg)')).toBeInTheDocument()
})

test('a save that fails says so and keeps the numbers', async () => {
  const { user } = await open('Bench Press')
  await press(user, 'More: Reps')
  const working = indexedDB
  vi.stubGlobal('indexedDB', { open: () => { throw new DOMException('No space left', 'QuotaExceededError') } })
  await press(user, 'Save')
  expect(await screen.findByText(/^Couldn't save on this phone/)).toBeInTheDocument()
  expect(numbers()).toEqual(['135', '1', '11'])
  vi.stubGlobal('indexedDB', working)
  await press(user, 'Save')
  expect(await screen.findByText(/^Saved: Bench Press, 1 x 11/)).toBeInTheDocument()
  expect(screen.queryByText(/^Couldn't save/)).not.toBeInTheDocument()
})

test("shows what's already on the phone: today's lines, and a newer last session than the imported one", async () => {
  await saveEntry(testEntry({ date: '2026-12-20', reps: 7 }))
  await saveEntry(testEntry({ date: localDate(), reps: 9 }))
  await open('Bench Press')
  expect(screen.getByText('Last time, 2026-12-20: 3 x 7 at 50 lbs')).toBeInTheDocument()
  expect(within(screen.getByRole('article')).getByRole('listitem')).toHaveTextContent('3 x 9 at 50 lbs')
})

test('removes a line only after a yes', async () => {
  await saveEntry(testEntry({ date: localDate() }))
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const { user } = await open()
  await press(user, 'Remove Bench Press, 3 x 10 at 50 lbs')
  expect(confirm).toHaveBeenCalledOnce()
  expect(await listAllEntries()).toHaveLength(1)
  await press(user, 'Remove Bench Press, 3 x 10 at 50 lbs')
  expect(await screen.findByText('Nothing logged today yet.')).toBeInTheDocument()
  expect(await listAllEntries()).toEqual([])
})

test('a day with nothing on it has a tip, until something is logged', async () => {
  const { user, container } = await open('Bench Press')
  expect(await screen.findByRole('complementary', { name: 'For today' })).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await press(user, 'Save')
  expect(await screen.findByRole('article')).toBeInTheDocument()
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
})

test('no tip when a workout is planned for today, or on the first day', async () => {
  vi.mocked(readPlannedDays).mockResolvedValueOnce([{ date: localDate(), exercises: [{ exercise_id: BENCH, name: 'Bench Press', sets: 3, reps: 5, weight: null }] }] as unknown as Awaited<ReturnType<typeof readPlannedDays>>)
  await open()
  expect(await screen.findByRole('button', { name: 'Do this workout' })).toBeInTheDocument()
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
  cleanup()
  vi.mocked(readLoggingExercises).mockResolvedValue(exercises.map(({ _id, name }) => ({ _id, name })))
  await open()
  expect(screen.getByText('Example')).toBeInTheDocument()
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument()
})

test("says so when the exercises can't be loaded", async () => {
  vi.mocked(readLoggingExercises).mockRejectedValue(new Error('offline'))
  render(<WorkoutGroups onStart={vi.fn()} rest={testRest()} />)
  expect(await screen.findByText(/^Couldn't load your exercises/)).toBeInTheDocument()
})

test('helps on the first day only: what to do, then what comes next', async () => {
  vi.mocked(readLoggingExercises).mockResolvedValue(exercises.map(({ _id, name }) => ({ _id, name })))
  await open()
  expect(screen.getByRole('heading', { name: 'Log your first exercise' })).toBeInTheDocument()
  expect(screen.getByText('After a workout, this screen shows what you did.')).toBeInTheDocument()
  await saveEntry(testEntry({ date: localDate() }))
  cleanup()
  await open()
  expect(screen.getByRole('link', { name: "See what's ready" })).toHaveAttribute('href', '#plan')
  expect(screen.queryByText('Example')).not.toBeInTheDocument()
  await saveEntry(testEntry({ date: '2026-01-02' }))
  cleanup()
  await open()
  expect(screen.getByRole('article')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: "See what's ready" })).not.toBeInTheDocument()
})

test("someone with only workouts from before the app isn't new", async () => {
  await open()
  expect(screen.getByText('Nothing logged today yet.')).toBeInTheDocument()
  expect(screen.queryByText('Example')).not.toBeInTheDocument()
  await saveEntry(testEntry({ date: localDate() }))
  cleanup()
  await open()
  expect(screen.queryByRole('link', { name: "See what's ready" })).not.toBeInTheDocument()
})

test('a workout without a plan is finished with a button, once, until more is logged', async () => {
  window.localStorage.removeItem('workoutPlanner.celebrations')
  const { user } = await open()
  expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
  await saveEntry(testEntry({ date: localDate(), sets: 3 }))
  await saveEntry(testEntry({ date: localDate(), sets: 1 }))
  cleanup()
  const { container } = await open()
  await press(user, 'Finish workout')
  expect(screen.getByRole('dialog', { name: 'Well done!' })).toHaveTextContent('Today: 1 exercise, 4 sets')
  expect(await axe(container)).toHaveNoViolations()
  await press(user, 'Thanks!')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Strength' })).toHaveFocus()
  expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
  // Also when the app is opened again
  cleanup()
  const { user: later } = await open('Bench Press')
  expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
  await press(later, 'Save')
  await screen.findByText(/^Saved: Bench Press/)
  await press(later, 'Finish workout')
  expect(screen.getByRole('dialog', { name: "That's a workout!" })).toBeInTheDocument()
})

test('the empty form says what comes next, and picking an exercise again starts from the next line of last time', async () => {
  const { user } = await open()
  expect(screen.getByRole('heading', { name: 'Log an exercise' })).toBeInTheDocument()
  const hint = 'Pick an exercise, then fill in its weight, sets and reps.'
  expect(screen.getByText(hint)).toBeInTheDocument()
  const pick = async () => {
    await user.click(screen.getByRole('combobox', { name: 'Exercise' }))
    await user.click(screen.getByRole('option', { name: 'Bench Press' }))
  }
  await pick()
  expect(screen.queryByText(hint)).not.toBeInTheDocument()
  await press(user, 'Save')
  await screen.findByText(/^Saved:/)
  await pick()
  expect(numbers()).toEqual(['185', '3', '5'])
})

test('Finish closes an open form, and asks first when changed numbers are not saved', async () => {
  await saveEntry(testEntry({ date: localDate() }))
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const { user } = await open('Bench Press')
  await press(user, 'More: Reps')
  await press(user, 'Finish workout')
  expect(confirm).toHaveBeenCalledExactlyOnceWith("The numbers you changed for Bench Press aren't saved yet. Finish without them?")
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
  await press(user, 'Finish workout')
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})

test('Finish does not ask when the numbers were not changed', async () => {
  await saveEntry(testEntry({ date: localDate() }))
  const confirm = vi.spyOn(window, 'confirm')
  const { user } = await open('Bench Press')
  await press(user, 'Finish workout')
  expect(confirm).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
})

test('says how many more reps were possible, for that set only', async () => {
  const { user, container } = await open('Bench Press')
  const left = (name: string) => within(screen.getByRole('group', { name: 'How many more reps could you have done?' })).getByRole('radio', { name })
  expect(left('Not sure')).toBeChecked()
  await user.click(left('2'))
  expect(await axe(container)).toHaveNoViolations()
  await press(user, 'Save')
  expect(await screen.findByText('Saved: Bench Press, 1 x 10 at 135 lbs · 2 reps in reserve')).toBeInTheDocument()
  await press(user, 'Add another set')
  expect(left('Not sure')).toBeChecked()
  await press(user, 'Save')
  await screen.findByText('Saved: Bench Press, 1 x 10 at 135 lbs')
  const [first, second] = await listAllEntries()
  expect(first).toMatchObject({ reps: 10, rir: 2 })
  expect(second).not.toHaveProperty('rir')
  await user.click(screen.getByRole('combobox', { name: 'Exercise' }))
  await user.click(screen.getByRole('option', { name: 'Plank' }))
  expect(screen.queryByRole('radio', { name: 'Not sure' })).not.toBeInTheDocument()
})

test("the next morning, coming back to the app shows a new day and keeps the form's numbers", async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 20) })
  try {
    const { user } = await open('Bench Press')
    await press(user, 'Save')
    expect(await screen.findByRole('button', { name: 'Finish workout' })).toBeInTheDocument()
    await press(user, 'Add another set')
    await user.clear(field(/^Reps/))
    await user.type(field(/^Reps/), '7')

    vi.setSystemTime(new Date(2026, 11, 22, 8))
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    expect(screen.queryByRole('button', { name: 'Finish workout' })).not.toBeInTheDocument()
    expect(await screen.findByText(/^Last time, 2026-12-21/)).toBeInTheDocument()
    expect(field(/^Reps/)).toHaveValue('7')
    expect(readLoggingExercises).toHaveBeenLastCalledWith('2026-12-22')
  } finally {
    vi.useRealTimers()
  }
})

test('a rest starts once a line is saved, and stops when the workout is finished', async () => {
  const rest = testRest()
  const user = userEvent.setup()
  render(<WorkoutGroups onStart={vi.fn()} rest={rest} />)
  await user.click(await screen.findByRole('combobox', { name: 'Exercise' }))
  await user.click(screen.getByRole('option', { name: 'Bench Press' }))
  expect(rest.start).not.toHaveBeenCalled()
  await press(user, 'Save')
  await screen.findByText(/^Saved: Bench Press/)
  expect([vi.mocked(rest.start).mock.calls.length, vi.mocked(rest.stop).mock.calls.length]).toEqual([1, 0])
  await press(user, 'Finish workout')
  expect(rest.stop).toHaveBeenCalledOnce()
})

test('a planned day says what is next, and its last exercise ends the rest', async () => {
  const rest = testRest()
  const today = localDate()
  const planned = (exercise: LoggingExercise | undefined) => ({ exercise_id: exercise?._id ?? BENCH, name: exercise?.name ?? '', sets: 2, reps: 8, weight: '50', unit: 'lbs' as const })
  vi.mocked(readPlannedDays).mockResolvedValue([{ date: today, week: 3, kind: 'build', exercises: [planned(exercises[0]), planned(exercises[2])] }] as Awaited<ReturnType<typeof readPlannedDays>>)
  const user = userEvent.setup()
  render(<WorkoutGroups onStart={vi.fn()} started={{ from: 'plan', date: today }} rest={rest} />)
  await user.click(await screen.findByRole('button', { name: 'All 2 sets done: Bench Press' }))
  await screen.findByText('2 sets to go.')
  expect(vi.mocked(rest.setNext).mock.calls.map(([name]) => name).filter(Boolean)).toEqual(['set 1 of 2, Bench Press', 'set 1 of 2, Snatch'])
  expect(rest.stop).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'All 2 sets done: Snatch' }))
  await screen.findByRole('button', { name: 'Thanks!' })
  expect(rest.setNext).toHaveBeenLastCalledWith(undefined)
  expect(vi.mocked(rest.stop).mock.invocationCallOrder[0]).toBeGreaterThan(vi.mocked(rest.start).mock.invocationCallOrder[1] ?? Infinity)
})
