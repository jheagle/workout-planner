import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from './App'
import type { PlannedDay, PlannedExercise } from './plan/types'
import { fetchPlannedDays } from './data/fetchPlannedDays'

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
})
