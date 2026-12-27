import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import type { ProgressData } from '../../../core/src/progress/types'
import { readProgress } from '../data/progress/readProgress'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import ProgressCharts from './ProgressCharts'

vi.mock('../data/progress/readProgress', () => ({ readProgress: vi.fn() }))
vi.mock('../data/progress/readPastWorkouts', () => ({ readPastWorkouts: vi.fn(() => Promise.resolve({ workouts: [], names: new Map() })) }))

const progress: ProgressData = {
  unit: 'kg',
  // Up, then down: a bulk to March and a cut after it
  bodyWeight: [
    { date: '2026-01-01', amount: 70 },
    { date: '2026-02-01', amount: 73 },
    { date: '2026-03-01', amount: 76 },
    { date: '2026-04-01', amount: 73 },
    { date: '2026-05-01', amount: 70 }
  ],
  lifts: [
    { _id: '11111111-1111-4111-8111-111111111111', name: 'Bench press', points: [{ date: '2026-01-05', amount: 60 }] },
    { _id: '22222222-2222-4222-8222-222222222222', name: 'Squat', points: [{ date: '2026-01-05', amount: 100 }, { date: '2026-04-06', amount: 110 }] }
  ],
  activeDays: { lifting: ['2026-04-06', '2026-04-08'], other: ['2026-04-07', '2026-04-08'] },
  muscles: [{ name: 'Quadriceps', weeks: [{ week: '2026-04-06', sets: 6 }] }]
}

beforeEach(() => {
  savePreferredUnit('kg')
  vi.mocked(readProgress).mockResolvedValue(progress)
})

afterEach(() => {
  localStorage.clear()
  cleanup()
})

describe('ProgressCharts', () => {
  test('starts with the lift that has the most days, and body weight', async () => {
    render(<ProgressCharts onAgain={vi.fn()} />)
    expect(screen.getByText('Loading progress...')).toBeInTheDocument()
    const lift = await screen.findByRole('figure', { name: 'Squat: estimated one-rep max' })
    // The latest day, with the phase it was in
    expect(within(lift).getByText(/on 2026-04-06, trend 110 kg, cut/)).toHaveTextContent('110 kg on 2026-04-06')
    expect(screen.getByRole('figure', { name: 'Body weight' })).toBeInTheDocument()
    expect(screen.getByRole('figure', { name: 'Training days a week' })).toBeInTheDocument()
    expect(screen.getByRole('figure', { name: 'Sets a week for each muscle' })).toBeInTheDocument()
  })

  test('shows another lift', async () => {
    render(<ProgressCharts onAgain={vi.fn()} />)
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Exercise' }), 'Bench press')
    expect(screen.getByRole('figure', { name: 'Bench press: estimated one-rep max' })).toHaveTextContent('60 kg on 2026-01-05')
    expect(screen.queryByRole('figure', { name: /Squat/ })).not.toBeInTheDocument()
  })

  test('reads the data again for a new version: lifts show up, and the picked one stays', async () => {
    vi.mocked(readProgress).mockResolvedValueOnce({ ...progress, bodyWeight: [], lifts: [] })
    const { rerender } = render(<ProgressCharts version={0} onAgain={vi.fn()} />)
    expect(await screen.findByText(/^An exercise gets its chart here after/)).toBeInTheDocument()
    rerender(<ProgressCharts version={1} onAgain={vi.fn()} />)
    const picker = await screen.findByRole('combobox', { name: 'Exercise' })
    expect(screen.getByRole('figure', { name: /^Squat/ })).toBeInTheDocument()
    await userEvent.selectOptions(picker, 'Bench press')
    vi.mocked(readProgress).mockResolvedValueOnce({ ...progress, bodyWeight: [] })
    rerender(<ProgressCharts version={2} onAgain={vi.fn()} />)
    await vi.waitFor(() => { expect(screen.queryByRole('figure', { name: 'Body weight' })).not.toBeInTheDocument() })
    expect(screen.getByRole('figure', { name: /^Bench press/ })).toBeInTheDocument()
  })

  test('starts a new trend on a new machine', async () => {
    const points = ([['2026-01-05', 200], ['2026-01-12', 210], ['2026-01-19', 70], ['2026-01-26', 80]] as const).map(([date, amount]) => ({ date, amount }))
    vi.mocked(readProgress).mockResolvedValueOnce({ ...progress, lifts: [{ _id: '33333333-3333-4333-8333-333333333333', name: 'Hip adduction', points, newMachine: ['2026-01-19'] }] })
    render(<ProgressCharts onAgain={vi.fn()} />)
    const lift = await screen.findByRole('figure', { name: /Hip adduction/ })
    // Without the split, a day in January would average all four
    expect(lift).toHaveTextContent('80 kg on 2026-01-26, trend 75 kg')
    expect(within(lift).getAllByTestId('new-machine')).toHaveLength(1)
    expect(within(lift).getByText('New machine')).toBeInTheDocument()
    const slider = within(lift).getByRole('slider')
    fireEvent.change(slider, { target: { value: '2' } })
    expect(slider).toHaveAttribute('aria-valuetext', '2026-01-19: 70 kg, trend 75 kg, bulk, new machine')
    fireEvent.change(slider, { target: { value: '1' } })
    expect(slider).toHaveAttribute('aria-valuetext', '2026-01-12: 210 kg, trend 205 kg, bulk')
    await userEvent.click(within(lift).getByText('Show as a table'))
    expect(within(lift).getByRole('rowheader', { name: '2026-01-19 (new machine)' })).toBeInTheDocument()
    // The other charts have no such line
    expect(screen.getAllByTestId('new-machine')).toHaveLength(1)
  })

  test('shows the weights in the preferred unit', async () => {
    savePreferredUnit('lbs')
    render(<ProgressCharts onAgain={vi.fn()} />)
    expect(await screen.findByRole('figure', { name: 'Body weight' })).toHaveTextContent('154.3 lbs on 2026-05-01')
  })

  test('moves to another day from the keyboard', async () => {
    render(<ProgressCharts onAgain={vi.fn()} />)
    const slider = await screen.findByRole('slider', { name: 'Day in Body weight' })
    expect(slider).toHaveAttribute('aria-valuetext', '2026-05-01: 70 kg, trend 70 kg, cut')
    fireEvent.change(slider, { target: { value: '1' } })
    expect(slider).toHaveAttribute('aria-valuetext', '2026-02-01: 73 kg, trend 73 kg, bulk')
    expect(screen.getByRole('figure', { name: 'Body weight' })).toHaveTextContent('73 kg on 2026-02-01')
  })

  test('has every number in a table, the latest first', async () => {
    render(<ProgressCharts onAgain={vi.fn()} />)
    const weight = await screen.findByRole('figure', { name: 'Body weight' })
    await userEvent.click(within(weight).getByText('Show as a table'))
    const rows = within(weight).getAllByRole('row').map(row => [...row.children].map(cell => cell.textContent))
    expect(rows).toHaveLength(6)
    expect(rows[1]).toEqual(['2026-05-01', '70', '70', 'Cut'])
    expect(rows[5]).toEqual(['2026-01-01', '70', '70', 'Bulk'])
  })

  test('says so when there is nothing yet, or it cannot be loaded', async () => {
    vi.mocked(readProgress).mockResolvedValueOnce({ unit: 'kg', bodyWeight: [], lifts: [], activeDays: { lifting: [], other: [] }, muscles: [] })
    render(<ProgressCharts onAgain={vi.fn()} />)
    expect(await screen.findByRole('link', { name: 'Log your first exercise' })).toHaveAttribute('href', '#today')
    expect(screen.getByText('Example')).toBeInTheDocument()
    cleanup()
    vi.mocked(readProgress).mockRejectedValueOnce(new Error('offline'))
    render(<ProgressCharts onAgain={vi.fn()} />)
    expect(await screen.findByText('Unable to load progress.')).toBeInTheDocument()
  })

  test('accessibility with axe', async () => {
    const { container } = render(<ProgressCharts onAgain={vi.fn()} />)
    await screen.findByRole('figure', { name: 'Body weight' })
    expect(await axe(container)).toHaveNoViolations()
  })
})
