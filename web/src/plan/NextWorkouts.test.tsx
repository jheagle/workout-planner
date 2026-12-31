import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
    render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Next planned workouts')
    expect(screen.getByRole('paragraph')).toHaveTextContent('Loading...')
  })

  test('renders with no planned workouts', async () => {
    render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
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
    render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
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
    render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Next planned workouts')
    expect(await screen.findByRole('heading', { level: 3 })).toHaveTextContent('Saturday 2024-06-01, week 1 (build)')
    expect(screen.getByRole('list')).toBeInTheDocument()
    expect(screen.getByText('Squat').closest('li')).toHaveTextContent('Squat 3x5 at 100 kg')
    expect(screen.getByText('Bench Press').closest('li')).toHaveTextContent('Bench Press 3x5 at 80 kg')
  })

  test('sums up a long workout, and opens and closes its full list', async () => {
    const names = ['Squat', 'Deadlift', 'Leg press', 'Calf raise']
    savePlannedDays([{
      date: '2024-06-01', week: 1, kind: 'build', focus: ['legs', 'glutes'],
      exercises: names.map((name, index) => ({ exercise_id: `${String(index)}1111111-1111-4111-8111-111111111111`, name, sets: 3, reps: 5 }))
    }])
    const { container } = render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
    expect(await screen.findByText('Legs and glutes')).toHaveProperty('parentElement.textContent', 'Legs and glutes, 4 exercises, 12 sets')
    expect(screen.getByText('Squat, Deadlift, Leg press')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Show all 4 exercises: 2024-06-01', expanded: false }))
    expect(screen.getAllByRole('listitem').map(({ textContent }) => textContent)).toEqual(names.map(name => `${name} 3x5`))
    expect(screen.queryByText('Squat, Deadlift, Leg press')).not.toBeInTheDocument()
    expect(await axe(container)).toHaveNoViolations()
    await userEvent.click(screen.getByRole('button', { name: 'Show less: 2024-06-01', expanded: true }))
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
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
    render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
    expect(await screen.findByRole('heading', { level: 3 })).toHaveTextContent('Saturday 2024-06-01, week 1 (build)')
    expect(screen.getByText('Squat').closest('li')).toHaveTextContent('Squat 3x5 at 220.5 lbs (100 kg)')
    expect(screen.getByText('Bench Press').closest('li')).toHaveTextContent('Bench Press 3x5 at 176.4 lbs (80 kg)')
  })

  test('shows two days, and more with each tap, down to the last', async () => {
    const dates = ['2026-12-28', '2026-12-31', '2027-01-04', '2027-01-07', '2027-01-11', '2027-01-14', '2027-01-18'] as const
    savePlannedDays(dates.map(date => ({ date, week: 3, kind: 'build', exercises: [{ exercise_id: '11111111-1111-4111-8111-111111111111', name: 'Squat', sets: 3, reps: 5 }] })))
    const onStart = vi.fn()
    const user = userEvent.setup()
    render(<NextWorkouts onPlanned={vi.fn()} onStart={onStart} />)
    expect(await screen.findAllByRole('heading', { level: 3 })).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Show more days' }))
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(6)
    // The first new one has the focus, for a keyboard or a screen reader
    expect(screen.getByRole('heading', { name: /2027-01-04/ })).toHaveFocus()
    await user.click(screen.getByRole('button', { name: /2027-01-04/ }))
    expect(onStart).toHaveBeenCalledWith('2027-01-04')

    await user.click(screen.getByRole('button', { name: 'Show more days' }))
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(7)
    expect(screen.getByRole('heading', { name: /2027-01-18/ })).toHaveFocus()
    expect(screen.queryByRole('button', { name: 'Show more days' })).not.toBeInTheDocument()
  })

  test('two days or fewer have no button for more', async () => {
    savePlannedDays([{ date: '2026-12-28', week: 3, kind: 'build' }, { date: '2026-12-31', week: 3, kind: 'build' }])
    render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
    await screen.findAllByRole('heading', { level: 3 })
    expect(screen.queryByRole('button', { name: 'Show more days' })).not.toBeInTheDocument()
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
    const { container } = render(<NextWorkouts onPlanned={vi.fn()} onStart={vi.fn()} />)
    await screen.findByRole('heading', { level: 3 })
    const results = await axe(container)
    expect(results).toHaveNoViolations()
  })
})
