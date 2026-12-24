import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from './App'
import type { PlannedDay, PlannedExercise } from './plan/types'
import { fetchPlannedDays } from './data/fetchPlannedDays'
import { importBackup } from './data/backup/importBackup'
import { listAllEntries } from './data/entries/listAllEntries'
import { localDate } from '../../core/src/dates/localDate'
import { testEntry } from './test/testEntry'

// The database stub: the page's reads never reach the API here; each test gives the days the read resolves to.
// The reads themselves are tested against a real test database in core (core/src/reads/*.test.ts).
vi.mock('./data/fetchPlannedDays', () => ({
  fetchPlannedDays: vi.fn(() => Promise.resolve([]))
}))

vi.mock('./data/progress/fetchProgress', () => ({
  fetchProgress: vi.fn(() => Promise.resolve({ unit: 'kg', bodyWeight: [], lifts: [], activeDays: { lifting: [], other: [] }, muscles: [] }))
}))

vi.mock('./data/exercises/fetchLoggingExercises', () => ({ fetchLoggingExercises: vi.fn(() => Promise.resolve([])) }))

vi.mock('./data/entries/listAllEntries', () => ({ listAllEntries: vi.fn(() => Promise.resolve([])) }))

vi.mock('./data/backup/importBackup', () => ({ importBackup: vi.fn() }))

/**
 * The days the next read of the saved plan gives.
 * @param days - The planned days to read back.
 */
const savePlannedDays = (days: PlannedDay[]): void => {
  vi.mocked(fetchPlannedDays).mockResolvedValueOnce(days)
}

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
        name: 'Squat',
        sets: 3,
        reps: 5,
        weight: '100',
        unit: 'kg'
      },
      {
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
    await screen.findByRole('heading', { level: 3 })
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })

  test('entries put back from a backup show in the list right away', async () => {
    const entry = testEntry({ date: localDate() })
    vi.mocked(importBackup).mockResolvedValueOnce({ added: 1, already: 0 })
    render(<App />)
    await screen.findByText('Nothing logged today yet.')
    vi.mocked(listAllEntries).mockResolvedValueOnce([{ ...entry, _id: entry.exercise_id, order: 1, saved_at: '2026-12-24T15:00:00.000Z' }])
    await userEvent.upload(screen.getByLabelText(/^Put back a backup/), new File(['{}'], 'backup.json'))
    expect(await screen.findByText(/^Put back 1 entry\./)).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: /^Remove Unknown exercise, 3 x 10/ })).toBeInTheDocument()
  })
})
