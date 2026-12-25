import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import type { MusclePriorityStat } from '../../../core/src/records/types'
import { readMusclePriority } from '../data/plan/readMusclePriority'
import RestedMuscles from './RestedMuscles'

vi.mock('../data/plan/readMusclePriority', () => ({ readMusclePriority: vi.fn() }))
afterEach(cleanup)

const muscle = (name: string, values: Partial<MusclePriorityStat> = {}): MusclePriorityStat => ({
  muscleId: crypto.randomUUID(), name, group: name, daysSinceLastWorked: 5, timesWorkedThisWeek: 0, weeklySets: 0, weeklyTarget: 10, needsPriority: true, ...values
})

test('lists the rested muscles in order, with the rest a tap away, and names the others', async () => {
  vi.mocked(readMusclePriority).mockResolvedValue([
    muscle('Neck', { daysSinceLastWorked: Infinity }),
    ...Array.from({ length: 8 }, (_, index) => muscle(`Muscle ${String(index)}`)),
    muscle('Chest', { needsPriority: false, daysSinceLastWorked: 1, weeklySets: 6 }),
    muscle('Glutes', { needsPriority: false, weeklySets: 12 })
  ])
  const { container } = render(<RestedMuscles />)
  const [first, more] = await screen.findAllByRole('list')
  expect(within(first as HTMLElement).getAllByRole('listitem')).toHaveLength(8)
  expect(within(first as HTMLElement).getAllByRole('listitem')[0]).toHaveTextContent('Neck not yet')
  expect(more).toHaveTextContent('Muscle 7 5 days ago')
  expect(screen.getByText('1 more')).toBeInTheDocument()
  expect(screen.getByText('Still resting: Chest.')).toBeInTheDocument()
  expect(screen.getByText('Done for the week: Glutes.')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
})

test('says what to do when nothing was logged, and when everything rests', async () => {
  vi.mocked(readMusclePriority).mockResolvedValueOnce([])
  const { rerender } = render(<RestedMuscles version={0} />)
  expect(await screen.findByRole('link', { name: 'Log your first exercise' })).toHaveAttribute('href', '#today')
  expect(screen.getByRole('figure')).toHaveTextContent(/^Example/)
  vi.mocked(readMusclePriority).mockResolvedValueOnce([muscle('Chest', { needsPriority: false, daysSinceLastWorked: 0 })])
  rerender(<RestedMuscles version={1} />)
  expect(await screen.findByText(/^Everything is resting/)).toBeInTheDocument()
  expect(screen.queryByRole('figure')).not.toBeInTheDocument()
})
