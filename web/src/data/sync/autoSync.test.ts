import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { tellSaved } from '../store/watchSaves'
import { ServerRefusal } from './askServer'
import type { SyncState } from './autoSync'
import { autoSync } from './autoSync'
import { saveWifiOnly } from './wifiOnly'

let stop: (() => void) | undefined
beforeEach(() => {
  vi.useFakeTimers()
  window.localStorage.clear()
})
afterEach(() => {
  stop?.()
  vi.useRealTimers()
  Reflect.deleteProperty(navigator, 'connection')
  Reflect.deleteProperty(document, 'visibilityState')
})

/** Let what's waiting go on, without time passing. */
const settle = () => vi.advanceTimersByTimeAsync(0)
const open = async (sync = vi.fn(() => Promise.resolve(true)), isReady = () => Promise.resolve(true)) => {
  const states: SyncState[] = []
  const started = autoSync(isReady, sync, state => { states.push(state) })
  stop = started.stop
  await settle()
  return { ...started, sync, states }
}
const show = async (visibilityState: 'visible' | 'hidden') => {
  Object.defineProperty(document, 'visibilityState', { value: visibilityState, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
  await settle()
}

test('syncs when the app opens, and once for a few saves in a row', async () => {
  const { sync, states } = await open()
  expect(states).toEqual(['syncing', 'done'])
  tellSaved()
  await vi.advanceTimersByTimeAsync(1500)
  tellSaved()
  await vi.advanceTimersByTimeAsync(1500)
  expect(sync).toHaveBeenCalledTimes(1)
  await vi.advanceTimersByTimeAsync(500)
  expect(sync).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(3_600_000)
  expect(sync).toHaveBeenCalledTimes(2)
})

test('a save right before the phone is locked goes at once, and coming back syncs unless it just did', async () => {
  const { sync } = await open()
  tellSaved()
  await show('hidden')
  expect(sync).toHaveBeenCalledTimes(2)
  await show('visible')
  expect(sync).toHaveBeenCalledTimes(2)
  await vi.advanceTimersByTimeAsync(31_000)
  await show('hidden')
  expect(sync).toHaveBeenCalledTimes(2)
  await show('visible')
  expect(sync).toHaveBeenCalledTimes(3)
})

test('one at a time: what is saved during one goes with the next', async () => {
  const ends: Array<(isDone: boolean) => void> = []
  const { sync } = await open(vi.fn(() => new Promise<boolean>(resolve => { ends.push(resolve) })))
  tellSaved()
  await vi.advanceTimersByTimeAsync(5000)
  expect(sync).toHaveBeenCalledTimes(1)
  ends[0]?.(true)
  await settle()
  expect(sync).toHaveBeenCalledTimes(2)
  ends[1]?.(true)
  await settle()
  expect(sync).toHaveBeenCalledTimes(2)
})

test('without a connection it waits longer each time, and goes on as soon as there is one', async () => {
  const { sync, states } = await open(vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))))
  expect(states.at(-1)).toBe('unreachable')
  const minutes = async (count: number) => {
    await vi.advanceTimersByTimeAsync(count * 60_000)
    return sync.mock.calls.length
  }
  expect([await minutes(1), await minutes(1), await minutes(1), await minutes(4)]).toEqual([2, 2, 3, 4])
  sync.mockResolvedValue(true)
  window.dispatchEvent(new Event('online'))
  await settle()
  expect(states.at(-1)).toBe('done')
  expect(await minutes(60)).toBe(5)
})

test.each<[Error, SyncState]>([
  [new ServerRefusal(503, 'Busy'), 'unreachable'], [new ServerRefusal(429, 'Too often'), 'unreachable'],
  [new ServerRefusal(409, 'A different one is stored'), 'failed'], [new Error('A change was altered'), 'failed']
])('%s: %s', async (error, state) => {
  const { states } = await open(vi.fn(() => Promise.reject(error)))
  expect(states).toEqual(['syncing', state])
})

test('once signed out it asks nothing more, until the user signs in again', async () => {
  const { sync, states, run } = await open(vi.fn(() => Promise.reject(new ServerRefusal(401, 'Sign in first'))))
  tellSaved()
  await vi.advanceTimersByTimeAsync(60_000)
  await show('visible')
  expect([sync.mock.calls.length, states.at(-1)]).toEqual([1, 'signedOut'])
  sync.mockResolvedValue(true)
  run()
  await settle()
  expect(states.at(-1)).toBe('done')
})

test('without an account nothing is asked', async () => {
  const { sync, states } = await open(undefined, () => Promise.resolve(false))
  tellSaved()
  await vi.advanceTimersByTimeAsync(5000)
  expect(sync).not.toHaveBeenCalled()
  expect(new Set(states)).toEqual(new Set(['off']))
})

test('Wi-Fi only: waits on mobile data, goes when Wi-Fi comes, and right away when asked to', async () => {
  const connection = Object.assign(new EventTarget(), { type: 'cellular' })
  Object.defineProperty(navigator, 'connection', { value: connection, configurable: true })
  saveWifiOnly(true)
  const { sync, states, run } = await open()
  expect([sync.mock.calls.length, states]).toEqual([0, ['wifi']])
  run()
  await settle()
  expect(sync).toHaveBeenCalledTimes(1)
  tellSaved()
  await vi.advanceTimersByTimeAsync(5000)
  expect([sync.mock.calls.length, states.at(-1)]).toEqual([1, 'wifi'])
  connection.type = 'wifi'
  connection.dispatchEvent(new Event('change'))
  await settle()
  expect([sync.mock.calls.length, states.at(-1)]).toEqual([2, 'done'])
})

test('Sync now during another one still counts as asked for, also on mobile data', async () => {
  const connection = Object.assign(new EventTarget(), { type: 'wifi' })
  Object.defineProperty(navigator, 'connection', { value: connection, configurable: true })
  saveWifiOnly(true)
  let end: ((isDone: boolean) => void) | undefined
  const { sync, run } = await open(vi.fn(() => new Promise<boolean>(resolve => { end = resolve })))
  connection.type = 'cellular'
  run()
  end?.(true)
  await settle()
  expect(sync).toHaveBeenCalledTimes(2)
})

test('after it is stopped, nothing happens any more', async () => {
  const { sync, states, stop: end } = await open()
  tellSaved()
  end()
  window.dispatchEvent(new Event('online'))
  await vi.advanceTimersByTimeAsync(60_000)
  expect([sync.mock.calls.length, states.length]).toEqual([1, 2])
})
