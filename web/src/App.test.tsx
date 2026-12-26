import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from './App'
import type { PlannedDay, PlannedExercise } from './plan/types'
import { readPlannedDays } from './data/plan/readPlannedDays'
import { importBackup } from './data/backup/importBackup'
import { listAllEntries } from './data/entries/listAllEntries'
import { localDate } from '../../core/src/dates/localDate'
import { testEntry } from './test/testEntry'

// The page's reads are tested with a real store in data/readsFromStore.test.ts; each test gives the days it wants.
vi.mock('./data/plan/readPlannedDays', () => ({
  readPlannedDays: vi.fn(() => Promise.resolve([]))
}))

vi.mock('./data/plan/readMusclePriority', () => ({ readMusclePriority: vi.fn(() => Promise.resolve([])) }))

vi.mock('./data/progress/readProgress', () => ({
  readProgress: vi.fn(() => Promise.resolve({ unit: 'kg', bodyWeight: [], lifts: [], activeDays: { lifting: [], other: [] }, muscles: [] }))
}))

vi.mock('./data/exercises/readLoggingExercises', () => ({ readLoggingExercises: vi.fn(() => Promise.resolve([])) }))

vi.mock('./data/exercises/readExerciseFilters', () => ({ readExerciseFilters: vi.fn(() => Promise.resolve({ muscles: [], equipment: [] })) }))

vi.mock('./data/entries/listAllEntries', () => ({ listAllEntries: vi.fn(() => Promise.resolve([])) }))

vi.mock('./data/backup/importBackup', () => ({ importBackup: vi.fn() }))

/**
 * The days the next read of the saved plan gives.
 * @param days - The planned days to read back.
 */
const savePlannedDays = (days: PlannedDay[]): void => {
  vi.mocked(readPlannedDays).mockResolvedValueOnce(days)
}

/**
 * Go to an address, as a link or the back button does.
 * @param hash - The end of the address, such as #plan.
 */
const goTo = (hash: string): void => {
  act(() => {
    window.history.replaceState(null, '', hash || '/')
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
}

beforeEach(() => { window.history.replaceState(null, '', '/') })

afterEach(() => {
  cleanup()
})

describe('App', () => {
  test('renders a main landmark', () => {
    render(<App />)
    expect(screen.getByRole('main')).toBeInTheDocument()
  })

  test('accessibility with axe', async () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-CA')
    const exercises: PlannedExercise[] = [
      {
        exercise_id: '11111111-1111-4111-8111-111111111111',
        name: 'Squat',
        sets: 3,
        reps: 5,
        weight: '100',
        unit: 'kg'
      },
      {
        exercise_id: '22222222-2222-4222-8222-222222222222',
        name: 'Bench Press',
        sets: 3,
        reps: 5,
        weight: '80',
        unit: 'kg'
      }
    ]
    const plannedDays: PlannedDay[] = [
      {
        date: '2024-06-01',
        week: 1,
        kind: 'build',
        exercises: exercises
      }
    ]
    savePlannedDays(plannedDays)
    const { container } = render(<App />)
    await screen.findByRole('heading', { name: 'Log your first exercise' })
    expect(await axe(container)).toHaveNoViolations()
    goTo('#settings')
    expect(await axe(container)).toHaveNoViolations()
  })

  test('entries put back from a backup show in the list right away', async () => {
    const entry = testEntry({ date: localDate() })
    vi.mocked(importBackup).mockResolvedValueOnce({ added: 1, already: 0 })
    render(<App />)
    await screen.findByRole('heading', { name: 'Log your first exercise' })
    vi.mocked(listAllEntries).mockResolvedValueOnce([{ ...entry, _id: entry.exercise_id, order: 1, saved_at: '2026-12-24T15:00:00.000Z' }])
    goTo('#settings')
    await userEvent.upload(screen.getByLabelText(/^Put back a backup/), new File(['{}'], 'backup.json'))
    expect(await screen.findByText(/^Put back 1 entry\./)).toBeInTheDocument()
    goTo('#today')
    expect(await screen.findByRole('button', { name: /^Remove Unknown exercise, 3 x 10/ })).toBeInTheDocument()
  })

  test('opens on Today, with the other screens out of reach of the keyboard', () => {
    render(<App />)
    expect(screen.getByRole('link', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByLabelText('Today')).not.toHaveAttribute('inert')
    expect(screen.getByLabelText('Plan')).toHaveAttribute('inert')
    expect(screen.getByLabelText('Progress')).toHaveAttribute('inert')
  })

  test('the bar goes to each screen', async () => {
    render(<App />)
    await userEvent.click(screen.getByRole('link', { name: 'Progress' }))
    await waitFor(() => { expect(screen.getByLabelText('Progress')).not.toHaveAttribute('inert') })
    expect(screen.getByRole('link', { name: 'Progress' })).toHaveAttribute('aria-current', 'page')
    expect(window.location.hash).toBe('#progress')
  })

  test('a swipe changes the address once it settles, and not halfway', async () => {
    render(<App />)
    const scroller = screen.getByLabelText('Today').parentElement as HTMLElement
    Object.defineProperty(scroller, 'clientWidth', { value: 400 })
    scroller.scrollLeft = 600
    fireEvent.scroll(scroller)
    await new Promise(resolve => { setTimeout(resolve, 200) })
    expect(window.location.hash).toBe('')
    scroller.scrollLeft = 800
    fireEvent.scroll(scroller)
    await waitFor(() => { expect(window.location.hash).toBe('#progress') })
  })

  test('Settings closes to the screen it was opened from', () => {
    render(<App />)
    goTo('#plan')
    expect(screen.queryByLabelText('Settings')).not.toBeInTheDocument()
    goTo('#settings')
    expect(within(screen.getByLabelText('Settings')).getByRole('heading', { name: 'Backup' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Done' })).toHaveAttribute('href', '#plan')
  })
})

test('on a new day, a planned day started yesterday is over and the plan is read again', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 21, 20) })
  try {
    window.localStorage.setItem('workoutPlanner.startedDay', '2026-12-21 2026-12-23')
    render(<App />)
    await waitFor(() => { expect(readPlannedDays).toHaveBeenCalledWith('2026-12-23') })
    vi.mocked(readPlannedDays).mockClear()
    vi.setSystemTime(new Date(2026, 11, 22, 8))
    act(() => { document.dispatchEvent(new Event('visibilitychange')) })
    // The Plan screen and Today, both from the new day
    await waitFor(() => { expect(vi.mocked(readPlannedDays).mock.calls).toEqual([['2026-12-22'], ['2026-12-22']]) })
  } finally {
    vi.useRealTimers()
    window.localStorage.clear()
  }
})
