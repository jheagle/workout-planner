import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { addDays } from '../../../core/src/dates/addDays'
import type { PastWorkout } from '../../../core/src/logging/pastWorkouts'
import type { ExerciseId } from '../../../core/src/records/types'
import { readPastWorkouts } from '../data/progress/readPastWorkouts'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import PastWorkouts from './PastWorkouts'

vi.mock('../data/progress/readPastWorkouts', () => ({ readPastWorkouts: vi.fn() }))

const BENCH = '11111111-1111-4111-8111-111111111111'
const GONE = '22222222-2222-4222-8222-222222222222'
const names = new Map<ExerciseId, string>([[BENCH, 'Bench press']])
const day = (date: PastWorkout['date']): PastWorkout => ({ date, exercises: [{ exercise_id: BENCH, lines: [{ sets: 2, reps: 8, weight: { amount: 60, unit: 'kg' } }, { reps: 6, rir: 0, weight: { amount: 65, unit: 'kg' } }] }, { exercise_id: GONE, lines: [{ sets: 1, seconds: 45, weight: null }] }] })

beforeEach(() => { savePreferredUnit('kg') })
afterEach(() => {
  localStorage.clear()
  cleanup()
})

test('a day has its size, and what was done under it', async () => {
  vi.mocked(readPastWorkouts).mockResolvedValue({ workouts: [day('2026-12-25')], names })
  const { container } = render(<PastWorkouts version={0} onAgain={vi.fn()} />)
  await userEvent.click(await screen.findByText('Past workouts'))
  await userEvent.click(screen.getByText('Friday 2026-12-25'))
  expect(screen.getByText('2 exercises, 4 sets')).toBeVisible()
  expect(within(screen.getByText('Bench press').closest('li') ?? container).getAllByRole('listitem').map(line => line.textContent)).toEqual(['2 x 8 at 60 kg', '1 x 6 at 65 kg · 0 reps in reserve'])
  expect(screen.getByText('Unknown exercise')).toBeVisible()
  expect(await axe(container)).toHaveNoViolations()
})

test('shows ten days, then ten more', async () => {
  vi.mocked(readPastWorkouts).mockResolvedValue({ workouts: Array.from({ length: 12 }, (_, index) => day(addDays('2026-12-25', -index))), names })
  render(<PastWorkouts version={0} onAgain={vi.fn()} />)
  await userEvent.click(await screen.findByText('Past workouts'))
  expect(screen.getAllByText(/^\w+day 2026-12/)).toHaveLength(10)
  await userEvent.click(screen.getByRole('button', { name: 'Show more' }))
  expect(screen.getAllByText(/^\w+day 2026-12/)).toHaveLength(12)
  expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
})

test('is not there without a past workout, or when it cannot be read, and reads again for a new version', async () => {
  vi.mocked(readPastWorkouts).mockResolvedValueOnce({ workouts: [], names }).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ workouts: [day('2026-12-25')], names })
  const { container, rerender } = render(<PastWorkouts version={0} onAgain={vi.fn()} />)
  await vi.waitFor(() => { expect(readPastWorkouts).toHaveBeenCalled() })
  rerender(<PastWorkouts version={1} onAgain={vi.fn()} />)
  expect(container).toBeEmptyDOMElement()
  rerender(<PastWorkouts version={2} onAgain={vi.fn()} />)
  expect(await screen.findByText('Past workouts')).toBeInTheDocument()
})
