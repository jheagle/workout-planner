import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import RestBar from './RestBar'
import RestSelector from './RestSelector'
import { useRest } from './useRest'

function Page(): ReactNode {
  const rest = useRest()
  return <>
    <button type="button" onClick={rest.start}>Save</button>
    <button type="button" onClick={() => { rest.setNext('Row') }}>Plan</button>
    <RestSelector />
    <RestBar rest={rest} />
  </>
}

beforeEach(() => {
  window.localStorage.clear()
  vi.useFakeTimers({ now: new Date(2026, 11, 28, 18) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const press = (name: string): void => { fireEvent.click(screen.getByRole('button', { name })) }
const wait = (seconds: number): void => { act(() => { vi.advanceTimersByTime(seconds * 1000) }) }
const left = () => screen.queryByRole('timer')?.textContent
const isShown = () => screen.queryByRole('region', { name: 'Rest timer' }) !== null

test('counts down from two minutes, says when it is over, and starts again with the next save', () => {
  render(<Page />)
  expect(isShown()).toBe(false)
  press('Save')
  expect(left()).toBe('2:00')
  wait(55)
  expect(left()).toBe('1:05')
  wait(64)
  expect([left(), screen.getByRole('status').textContent]).toEqual(['0:01', ''])
  wait(1)
  expect([left(), screen.getByRole('status').textContent]).toEqual([undefined, 'Rest is over'])
  press('Save')
  expect([left(), screen.getByRole('status').textContent]).toEqual(['2:00', ''])
})

test('more time, during the rest and after it', () => {
  render(<Page />)
  press('Save')
  wait(20)
  press('30 more seconds')
  expect(left()).toBe('2:10')
  wait(200)
  press('30 more seconds')
  expect(left()).toBe('0:30')
})

test('skipping puts it away', () => {
  render(<Page />)
  press('Save')
  press('Skip')
  expect(isShown()).toBe(false)
  wait(130)
  expect(isShown()).toBe(false)
})

test('the time is right after the app was hidden, or closed', () => {
  const { unmount } = render(<Page />)
  press('Save')
  // A phone stops the timers, not the clock
  vi.setSystemTime(Date.now() + 50_000)
  act(() => { document.dispatchEvent(new Event('visibilitychange')) })
  expect(left()).toBe('1:10')
  unmount()
  vi.setSystemTime(Date.now() + 10_000)
  render(<Page />)
  expect(left()).toBe('1:00')
})

test('it goes away when nobody comes back to it', () => {
  render(<Page />)
  press('Save')
  wait(120 + 10 * 60 - 1)
  expect(isShown()).toBe(true)
  wait(1)
  expect(isShown()).toBe(false)
  expect(screen.getByText('', { selector: '[role=status]' })).toBeInTheDocument()
})

test('says which exercise is next', async () => {
  vi.useRealTimers()
  const { container } = render(<Page />)
  press('Plan')
  expect(isShown()).toBe(false)
  press('Save')
  expect(screen.getByText('Next: Row')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
})

test('another length is remembered, and a rest that is running keeps its own', () => {
  const { unmount } = render(<Page />)
  press('Save')
  fireEvent.change(screen.getByRole('combobox', { name: 'Rest timer' }), { target: { value: '90' } })
  expect(left()).toBe('2:00')
  unmount()
  render(<Page />)
  expect(screen.getByRole('combobox', { name: 'Rest timer' })).toHaveDisplayValue('1:30 min')
  press('Save')
  expect(left()).toBe('1:30')
})

test('turned off, saving starts nothing', () => {
  render(<Page />)
  fireEvent.change(screen.getByRole('combobox', { name: 'Rest timer' }), { target: { value: '0' } })
  press('Save')
  expect(isShown()).toBe(false)
})

test.each(['', 'x', '0', String(new Date(2030, 0, 1).getTime())])('a stored end of "%s" is no rest', stored => {
  window.localStorage.setItem('workoutPlanner.restEnd', stored)
  render(<Page />)
  expect(isShown()).toBe(false)
})
