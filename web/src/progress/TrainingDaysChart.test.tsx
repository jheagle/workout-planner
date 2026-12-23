import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test } from 'vitest'
import { axe } from 'vitest-axe'
import type { TrainingWeek } from '../../../core/src/progress/types'
import TrainingDaysChart from './TrainingDaysChart'

const weeks: TrainingWeek[] = [
  { week: '2026-01-19', lifting: 3, otherOnly: 2 },
  { week: '2026-01-26', lifting: 0, otherOnly: 0 },
  { week: '2026-02-02', lifting: 1, otherOnly: 0 }
]

afterEach(() => { cleanup() })

test('shows this week, and another one from the keyboard', () => {
  render(<TrainingDaysChart weeks={weeks} lastOther="2026-01-25" />)
  const chart = screen.getByRole('figure', { name: 'Training days a week' })
  expect(chart).toHaveTextContent('1 of 7 in the week of 2026-02-02: 1 day lifting, 0 days other activity')
  const slider = screen.getByRole('slider')
  fireEvent.change(slider, { target: { value: '0' } })
  expect(chart).toHaveTextContent('5 of 7 in the week of 2026-01-19')
  expect(slider).toHaveAttribute('aria-valuetext', 'Week of 2026-01-19: 3 days lifting, 2 days other activity')
})

test('says up to when other activity is known', () => {
  const { rerender } = render(<TrainingDaysChart weeks={weeks} lastOther="2026-01-25" />)
  expect(screen.getByText('Other activity is known up to 2026-01-25.')).toBeInTheDocument()
  rerender(<TrainingDaysChart weeks={weeks} lastOther={undefined} />)
  expect(screen.queryByText(/is known up to/)).not.toBeInTheDocument()
})

test('has every week in a table, the latest first, the empty ones too', async () => {
  render(<TrainingDaysChart weeks={weeks} lastOther={undefined} />)
  await userEvent.click(screen.getByText('Show as a table'))
  expect(screen.getAllByRole('row').map(row => row.textContent)).toEqual(['Week ofLiftingOnly other', '2026-02-0210', '2026-01-2600', '2026-01-1932'])
})

test('accessibility with axe', async () => {
  const { container } = render(<TrainingDaysChart weeks={weeks} lastOther="2026-01-25" />)
  expect(await axe(container)).toHaveNoViolations()
})
