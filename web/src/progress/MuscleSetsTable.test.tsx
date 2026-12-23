import { cleanup, render, screen, within } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { axe } from 'vitest-axe'
import type { MuscleWeeks } from '../../../core/src/progress/types'
import MuscleSetsTable from './MuscleSetsTable'

const muscles: MuscleWeeks[] = [
  { name: 'Calves', weeks: [] },
  { name: 'Biceps', weeks: [{ week: '2026-01-05', sets: 0.3 }, { week: '2026-01-12', sets: 5 }] },
  // The first week isn't one of those shown
  { name: 'Pectorals: Upper chest', weeks: [{ week: '2025-12-29', sets: 30 }, { week: '2026-01-05', sets: 9.9 }, { week: '2026-01-12', sets: 10 }] }
]

afterEach(() => { cleanup() })

test('shows every muscle by week, the most sets first, with a 0 for a screen reader', () => {
  render(<MuscleSetsTable muscles={muscles} weeks={['2026-01-05', '2026-01-12']} />)
  const table = within(screen.getByRole('figure', { name: 'Sets a week for each muscle' })).getByRole('table')
  expect(within(table).getAllByRole('row').map(row => [...row.children].map(cell => cell.textContent))).toEqual([
    ['Muscle', 'Jan 5', 'Jan 12'],
    ['Pectorals: Upper chest', '10', '10'],
    ['Biceps', '<1', '5'],
    ['Calves', '0', '0']
  ])
})

test('colours a week by its real sets, not the rounded ones', () => {
  render(<MuscleSetsTable muscles={muscles} weeks={['2026-01-05', '2026-01-12']} />)
  const levels = screen.getAllByRole('cell').map(cell => /sets-\w+/.exec(cell.className)?.[0])
  expect(levels).toEqual(['sets-half', 'sets-target', 'sets-some', 'sets-half', undefined, undefined])
})

test('accessibility with axe', async () => {
  const { container } = render(<MuscleSetsTable muscles={muscles} weeks={['2026-01-05', '2026-01-12']} />)
  expect(await axe(container)).toHaveNoViolations()
})
