import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { readMusclePriority } from '../data/plan/readMusclePriority'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import PlanScreen from './PlanScreen'
import type { PlannedDay } from './types'

vi.mock('../data/plan/readMusclePriority', () => ({ readMusclePriority: vi.fn() }))
vi.mock('../data/plan/readPlannedDays', () => ({ readPlannedDays: vi.fn() }))
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const headings = (): Array<string | null> => screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent)

test('the planned workouts come first, or the muscles when nothing is planned', async () => {
  const day: PlannedDay = { date: '2026-12-28', week: 1, kind: 'build', exercises: [] }
  vi.mocked(readMusclePriority).mockResolvedValue([])
  vi.mocked(readPlannedDays).mockResolvedValueOnce([day]).mockResolvedValueOnce([])
  const onStart = vi.fn()
  const { rerender } = render(<PlanScreen version={0} onStart={onStart} />)
  expect(await screen.findByText('No exercises planned')).toBeInTheDocument()
  expect(headings()).toEqual(['Next planned workouts', 'Ready to train'])

  rerender(<PlanScreen version={1} onStart={onStart} />)
  await waitFor(() => { expect(headings()).toEqual(['Ready to train', 'Next planned workouts']) })
  // Changing places doesn't read anything again
  expect(readPlannedDays).toHaveBeenCalledTimes(2)
  expect(readMusclePriority).toHaveBeenCalledTimes(2)
})
