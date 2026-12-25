import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import type { PlannedDay, PlannedExercise } from './types'
import NextWorkouts from './NextWorkouts'
import { axe } from 'vitest-axe'
import { readPlannedDays } from '../data/plan/readPlannedDays'

// The page's reads are tested with a real store in data/readsFromStore.test.ts; each test gives the days it wants.
vi.mock('../data/plan/readPlannedDays', () => ({
  readPlannedDays: vi.fn(() => Promise.resolve([]))
}))

/**
 * The days the next read of the saved plan gives.
 * @param days - The planned days to read back.
 */
const savePlannedDays = (days: PlannedDay[]): void => {
  vi.mocked(readPlannedDays).mockResolvedValueOnce(days)
}

describe('NextWorkouts', () => {
  afterEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
    cleanup()
  })

  test('renders Loading before getting workouts', () => {
    render(<NextWorkouts onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Next planned workouts')
    expect(screen.getByRole('paragraph')).toHaveTextContent('Loading...')
  })

  test('renders with no planned workouts', async () => {
    render(<NextWorkouts onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Next planned workouts')
    expect(await screen.findByText(/Planning your own weeks/)).toHaveTextContent('Coming later')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  test('renders days with no planned exercises', async () => {
    const plannedDays: PlannedDay[] = [
      {
        date: '2024-06-01',
        week: 1,
        kind: 'build'
      }
    ]
    savePlannedDays(plannedDays)
    render(<NextWorkouts onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Next planned workouts')
    // The days arrive after the first render, from the read
    expect(await screen.findByRole('heading', { level: 3 })).toHaveTextContent('Saturday 2024-06-01, week 1 (build)')
    expect(screen.getByRole('paragraph')).toHaveTextContent('No exercises planned')
  })

  test('renders days having planned exercises', async () => {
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
    render(<NextWorkouts onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Next planned workouts')
    expect(await screen.findByRole('heading', { level: 3 })).toHaveTextContent('Saturday 2024-06-01, week 1 (build)')
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByText('Squat: 3x5 at 100 kg')).toBeInTheDocument()
    expect(screen.getByText('Bench Press: 3x5 at 80 kg')).toBeInTheDocument()
  })

  test('renders with the preferred unit and original in brackets', async () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-US')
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
    render(<NextWorkouts onStart={vi.fn()} />)
    expect(await screen.findByRole('heading', { level: 3 })).toHaveTextContent('Saturday 2024-06-01, week 1 (build)')
    expect(screen.getByText('Squat: 3x5 at 220.5 lbs (100 kg)')).toBeInTheDocument()
    expect(screen.getByText('Bench Press: 3x5 at 176.4 lbs (80 kg)')).toBeInTheDocument()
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
    const { container } = render(<NextWorkouts onStart={vi.fn()} />)
    await screen.findByRole('heading', { level: 3 })
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })
})
