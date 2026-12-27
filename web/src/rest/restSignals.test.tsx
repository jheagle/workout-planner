import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import RestBar from './RestBar'
import RestSelector from './RestSelector'
import { playRestSound, prepareRestSound } from './restSound'
import { useRest } from './useRest'

vi.mock('./restSound', async original => ({ ...await original<object>(), playRestSound: vi.fn(() => Promise.resolve()), prepareRestSound: vi.fn() }))

function Page(): ReactNode {
  const rest = useRest()
  return <><button type="button" onClick={rest.start}>Save</button><RestSelector /><RestBar rest={rest} /></>
}

const makeLock = () => {
  const lock = { released: false, release: vi.fn(() => { lock.released = true; return Promise.resolve() }) }
  return lock
}
let locks: Array<ReturnType<typeof makeLock>> = []
const request = vi.fn()
let isHidden = false

beforeEach(() => {
  window.localStorage.clear()
  vi.clearAllMocks()
  locks = []
  isHidden = false
  request.mockImplementation(() => { const lock = makeLock(); locks.push(lock); return Promise.resolve(lock) })
  Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } })
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => isHidden)
  vi.useFakeTimers({ now: new Date(2026, 11, 28, 18) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
  Reflect.deleteProperty(navigator, 'wakeLock')
})

const press = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); await Promise.resolve() }) }
const wait = (seconds: number) => act(() => vi.advanceTimersByTimeAsync(seconds * 1000))
const box = (name: string) => screen.getByRole('checkbox', { name })
const SOUND = 'Sound when rest is over'
const SCREEN = 'Keep the screen on while resting'
const show = async (hidden: boolean) => { isHidden = hidden; await act(async () => { document.dispatchEvent(new Event('visibilitychange')); await Promise.resolve() }) }

test('there is no sound until it is turned on, and then it plays once to hear it', async () => {
  render(<Page />)
  await press('Save')
  await wait(130)
  expect([prepareRestSound, playRestSound].map(each => vi.mocked(each).mock.calls.length)).toEqual([0, 0])
  fireEvent.click(box(SOUND))
  expect(playRestSound).toHaveBeenCalledTimes(1)
  expect(prepareRestSound).toHaveBeenCalled()
})

test('turned on, it plays once at the end, later with more time, and not after skipping', async () => {
  window.localStorage.setItem('workoutPlanner.restSound', 'on')
  render(<Page />)
  await press('Save')
  // Browsers want a tap before the first sound
  expect(prepareRestSound).toHaveBeenCalled()
  await press('30 more seconds')
  await wait(149)
  expect(playRestSound).not.toHaveBeenCalled()
  await wait(2)
  expect(playRestSound).toHaveBeenCalledTimes(1)
  await wait(60)
  await press('Save')
  await press('Skip')
  await wait(130)
  expect(playRestSound).toHaveBeenCalledTimes(1)
})

test('no sound long after the end, when the phone was asleep or the app closed', async () => {
  window.localStorage.setItem('workoutPlanner.restSound', 'on')
  const { unmount } = render(<Page />)
  await press('Save')
  // The clock goes on while the timers stand still
  vi.setSystemTime(Date.now() + 180_000)
  await wait(120)
  unmount()
  render(<Page />)
  await wait(5)
  expect(playRestSound).not.toHaveBeenCalled()
})

test('the screen stays on during a rest, and a little after it', async () => {
  render(<Page />)
  expect(request).not.toHaveBeenCalled()
  await press('Save')
  expect(request).toHaveBeenCalledExactlyOnceWith('screen')
  await wait(125)
  expect(locks[0]?.released).toBe(false)
  await wait(6)
  expect(locks[0]?.released).toBe(true)
})

test('skipping lets the screen go off, also while it was still being asked for', async () => {
  render(<Page />)
  await press('Save')
  await press('Skip')
  expect(locks[0]?.released).toBe(true)

  const late = makeLock()
  let give = (): void => undefined
  request.mockImplementationOnce(() => new Promise(resolve => { give = () => { resolve(late) } }))
  await press('Save')
  await press('Skip')
  await act(async () => { give(); await Promise.resolve() })
  expect(late.released).toBe(true)
})

test('it asks again when the app comes back during the rest, but not after it', async () => {
  render(<Page />)
  await press('Save')
  if (locks[0]) locks[0].released = true
  await show(true)
  expect(request).toHaveBeenCalledTimes(1)
  await show(false)
  expect(request).toHaveBeenCalledTimes(2)
  // It still has this one
  await show(false)
  expect(request).toHaveBeenCalledTimes(2)
  await wait(140)
  await show(false)
  expect(request).toHaveBeenCalledTimes(2)
})

test('turned off, or refused by the phone, the rest just goes on', async () => {
  render(<Page />)
  request.mockRejectedValueOnce(new Error('Low battery'))
  await press('Save')
  expect(screen.getByRole('timer')).toHaveTextContent('2:00')
  fireEvent.click(box(SCREEN))
  await press('Save')
  expect(request).toHaveBeenCalledTimes(1)
  cleanup()
  render(<Page />)
  expect(box(SCREEN)).not.toBeChecked()
})

test('the choices only show with a timer, and where the browser can do it', async () => {
  vi.useRealTimers()
  const { container } = render(<Page />)
  expect(box(SOUND)).not.toBeChecked()
  expect(box(SCREEN)).toBeChecked()
  expect(await axe(container)).toHaveNoViolations()
  fireEvent.change(screen.getByRole('combobox', { name: 'Rest timer' }), { target: { value: '0' } })
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
  cleanup()
  window.localStorage.clear()
  Reflect.deleteProperty(navigator, 'wakeLock')
  render(<Page />)
  expect(screen.getAllByRole('checkbox')).toEqual([box(SOUND)])
})
