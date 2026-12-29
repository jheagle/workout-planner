import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { testEntry } from '../../test/testEntry'
import { listAllEntries } from '../entries/listAllEntries'
import { saveEntry } from '../entries/saveEntry'
import { deleteAllData } from '../store/deleteAllData'
import { readDevice } from '../store/readDevice'
import { forgetStore } from '../store/userStore'
import { withStore } from '../store/withStore'
import { openSharedComputer } from './openSharedComputer'
import { signInShared } from './signInShared'
import { isSharedComputer, readTabKey, wasSharedComputer } from './tabKey'

const HOUR = 60 * 60 * 1000
/** The locks that open tabs hold. A closed tab's are gone. */
let locks: string[]
let signedOut: number

/** The page is gone with everything in its memory, but not what the browser keeps for the tab. */
const leavePage = async () => {
  vi.resetModules()
  forgetStore()
  locks = []
  const again = {
    ...await import('./openSharedComputer'), ...await import('./tabKey'),
    ...await import('../entries/listAllEntries'), ...await import('../entries/saveEntry')
  }
  return again
}
const closeTab = () => {
  window.sessionStorage.clear()
  return leavePage()
}
const device = () => withStore('readonly', readDevice)

beforeEach(() => {
  locks = []
  signedOut = 0
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as Navigator, { locks: {
    request: (name: string, _: LockOptions, work: () => Promise<void>) => {
      locks.push(name)
      return work().then(() => { locks = locks.filter(held => held !== name) })
    },
    query: () => Promise.resolve({ held: locks.map(name => ({ name })) })
  } }))
  vi.stubGlobal('fetch', vi.fn(() => { signedOut++; return Promise.resolve(Response.json({ email: null })) }))
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  window.localStorage.clear()
  window.sessionStorage.clear()
  forgetStore()
})
afterEach(async () => {
  await deleteAllData()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('the key is only in the tab, and loading the page again loses nothing', async () => {
  expect(await signInShared(() => Promise.resolve('ann'))).toBe('ann')
  await saveEntry(testEntry())
  expect(isSharedComputer()).toBe(true)
  expect(await device()).not.toHaveProperty('lock')
  // Nothing on the disk has it either
  const { bytes } = readTabKey() ?? {}
  expect(bytes).toHaveLength(44)
  expect(JSON.stringify(window.localStorage)).not.toContain(bytes)

  const page = await leavePage()
  await expect(page.listAllEntries()).rejects.toThrow(/key to the data on this shared computer is gone/)
  expect(await page.openSharedComputer()).toBe(true)
  expect(page.isSharedComputer()).toBe(true)
  expect(await page.listAllEntries()).toHaveLength(1)
  expect(signedOut).toBe(0)
})

test('after the tab is closed, the next one starts empty and signed out', async () => {
  await signInShared(() => Promise.resolve('ann'))
  await saveEntry(testEntry())
  const page = await closeTab()
  expect(await page.openSharedComputer()).toBe(true)
  expect([signedOut, page.isSharedComputer(), page.wasSharedComputer()]).toEqual([1, false, false])
  expect(await page.listAllEntries()).toEqual([])
  expect(await device()).toHaveProperty('lock')
})

test("yesterday's tab, opened again by the browser, is too old", async () => {
  await signInShared(() => Promise.resolve('ann'))
  await saveEntry(testEntry())
  let page = await leavePage()
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * HOUR })
  expect(await page.openSharedComputer()).toBe(true)
  expect(await page.listAllEntries()).toHaveLength(1)
  page = await leavePage()
  vi.setSystemTime(Date.now() + 2 * HOUR)
  await page.openSharedComputer()
  expect(signedOut).toBe(1)
  expect(await page.listAllEntries()).toEqual([])
})

test('a second tab gets the key from the first one', async () => {
  await signInShared(() => Promise.resolve('ann'))
  await saveEntry(testEntry())
  const key = readTabKey()
  // This test's own page stays the first tab
  window.sessionStorage.clear()
  vi.resetModules()
  const second = await import('./openSharedComputer')
  const { listAllEntries: listInSecond } = await import('../entries/listAllEntries')
  expect(await second.openSharedComputer()).toBe(true)
  expect(readTabKey()).toEqual(key)
  expect(await listInSecond()).toHaveLength(1)
})

test('when another tab has it but says nothing, nothing is deleted', async () => {
  await signInShared(() => Promise.resolve('ann'))
  const page = await closeTab()
  locks = ['workoutPlanner.shared']
  vi.stubGlobal('BroadcastChannel', class { postMessage() { /* Nobody hears it */ } close() { /* Nothing to do */ } })
  const wait = setTimeout
  vi.stubGlobal('setTimeout', (work: () => void, time: number) => wait(work, time === 3000 ? 0 : time))
  expect(await page.openSharedComputer()).toBe(false)
  expect(await device()).toBeDefined()
  expect(signedOut).toBe(0)
})

test('it never starts over workouts that are here already, and nobody is signed in then', async () => {
  await saveEntry(testEntry())
  const signIn = vi.fn()
  expect(await signInShared(signIn)).toBeNull()
  expect(signIn).not.toHaveBeenCalled()
  expect([isSharedComputer(), wasSharedComputer()]).toEqual([false, false])
  expect(await listAllEntries()).toHaveLength(1)
})

test('when signing in fails, this is a usual device again, with what was logged meanwhile', async () => {
  await expect(signInShared(async () => {
    await saveEntry(testEntry())
    throw new Error('Wrong code')
  })).rejects.toThrow('Wrong code')
  expect([isSharedComputer(), wasSharedComputer(), readTabKey()]).toEqual([false, false, undefined])
  const page = await closeTab()
  expect(await page.openSharedComputer()).toBe(true)
  expect(await page.listAllEntries()).toHaveLength(1)
  expect(signedOut).toBe(0)
})

test("a mark that was left behind never deletes a usual device's workouts", async () => {
  await saveEntry(testEntry())
  window.localStorage.setItem('workoutPlanner.shared', 'yes')
  expect(await openSharedComputer()).toBe(true)
  expect(await listAllEntries()).toHaveLength(1)
  expect(wasSharedComputer()).toBe(false)
})

test('signing in again on it goes on with what is there, for another 12 hours', async () => {
  await signInShared(() => Promise.resolve('ann'))
  await saveEntry(testEntry())
  const before = readTabKey()
  vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 12 * HOUR })
  await signInShared(() => Promise.resolve('ann'))
  expect(readTabKey()).toEqual({ bytes: before?.bytes, since: Date.now() })
  expect(await listAllEntries()).toHaveLength(1)
  // A failed try changes nothing either
  await expect(signInShared(() => Promise.reject(new Error('no')))).rejects.toThrow('no')
  expect(isSharedComputer()).toBe(true)
})
