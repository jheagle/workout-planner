import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { listAllEntries } from '../data/entries/listAllEntries'
import { saveEntry } from '../data/entries/saveEntry'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import { keyServer } from '../data/key/keyServer'
import { writeRecoveryKey } from '../data/key/writeRecoveryKey'
import { forgetStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { testEntry } from '../test/testEntry'
import SignOut from './SignOut'

type Entry = { place: number }

const ANN = '00000000-0000-4000-8000-000000000900'
const BO = '00000000-0000-4000-8000-000000000901'
let account: string
let locks: Map<string, unknown>
let entries: Entry[]
let isSignedIn: boolean
let refusesEntries: boolean

const server = (url: string, { method = 'GET', body }: RequestInit = {}): Promise<Response> => {
  const { pathname, searchParams } = new URL(url, 'https://a.example')
  const sent = typeof body === 'string' ? JSON.parse(body) as { entries?: object[] } : undefined
  if (pathname === '/sync/session' && method === 'DELETE') {
    isSignedIn = false
    return Promise.resolve(Response.json({ email: null }))
  }
  if (!isSignedIn) return Promise.resolve(Response.json({ error: 'Sign in first' }, { status: 401 }))
  if (pathname === '/sync/key') {
    if (method === 'POST') locks.set(account, sent)
    return Promise.resolve(Response.json({ account, lock: locks.get(account) ?? null }))
  }
  if (refusesEntries) return Promise.reject(new TypeError('Failed to fetch'))
  entries.push(...(sent?.entries ?? []).map((entry, index) => ({ ...entry, place: entries.length + index + 1 })))
  return Promise.resolve(Response.json({ entries: entries.slice(Number(searchParams.get('after'))), more: false }))
}

const onSignedOut = vi.fn()
const onRemoved = vi.fn()
const open = async () => {
  const { container } = render(<SignOut server={keyServer('/sync')} onSignedOut={onSignedOut} onRemoved={onRemoved} />)
  await press('Sign out')
  return container
}
const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }
/** Ann's account, on a device with one logged set. */
const logInAccount = async () => {
  await keepRecoveryKey(await writeRecoveryKey(), keyServer('/sync'))
  await saveEntry(testEntry())
}

beforeEach(() => {
  account = ANN
  locks = new Map()
  entries = []
  isSignedIn = true
  refusesEntries = false
  onSignedOut.mockClear()
  onRemoved.mockClear()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.stubGlobal('fetch', vi.fn(server))
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  window.localStorage.clear()
  forgetStore()
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  forgetStore()
})

test('on a shared computer the workouts go too, after the last ones are sent', async () => {
  await logInAccount()
  savePreferredUnit('lbs')
  const container = await open()
  expect(await screen.findByRole('heading', { name: 'Do others use this device?' })).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  expect(isSignedIn).toBe(true)
  await press('Sign out and remove them')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  expect(entries).toHaveLength(1)
  expect(isSignedIn).toBe(false)
  expect(await listAllEntries()).toEqual([])
  expect(window.localStorage).toHaveLength(0)
})

test('nothing is removed, and nobody signed out, while this device has the only copy of something', async () => {
  await logInAccount()
  refusesEntries = true
  await open()
  await press('Sign out and remove them')
  expect(await screen.findByText(/^Not everything on this device is in your account yet/)).toHaveAttribute('role', 'alert')
  expect([isSignedIn, onRemoved.mock.calls.length]).toEqual([true, 0])
  expect(await listAllEntries()).toHaveLength(1)

  // Also when the sign-in ran out meanwhile
  isSignedIn = false
  await press('Sign out and remove them')
  expect(await screen.findByText(/^Not everything on this device is in your account yet/)).toBeInTheDocument()
  expect(await listAllEntries()).toHaveLength(1)
})

test('the workouts stay when the user says so, and changing their mind does nothing', async () => {
  await logInAccount()
  await open()
  await press('Stay signed in')
  expect(isSignedIn).toBe(true)
  await press('Sign out')
  await press('Sign out and keep them here')
  await waitFor(() => { expect(onSignedOut).toHaveBeenCalledOnce() })
  expect([isSignedIn, onRemoved.mock.calls.length]).toEqual([false, 0])
  expect(await listAllEntries()).toHaveLength(1)
  // The account has it too, however soon after saving it was
  expect(entries).toHaveLength(1)
})

test("it doesn't ask when the workouts here aren't this account's", async () => {
  // Never in an account
  await saveEntry(testEntry())
  await open()
  await waitFor(() => { expect(onSignedOut).toHaveBeenCalledOnce() })
  cleanup()
  // Someone else's
  isSignedIn = true
  await logInAccount()
  account = BO
  await open()
  await waitFor(() => { expect(onSignedOut).toHaveBeenCalledTimes(2) })
  expect(entries).toEqual([])
  expect(await listAllEntries()).toHaveLength(2)
})

test('it says so when the browser cannot remove them, and can try again', async () => {
  await logInAccount()
  await open()
  const real = indexedDB.deleteDatabase.bind(indexedDB)
  const broken = vi.spyOn(indexedDB, 'deleteDatabase').mockImplementation(() => { throw new Error('no') })
  await press('Sign out and remove them')
  expect(await screen.findByText(/^You're signed out, but your workouts are still on this device/)).toBeInTheDocument()
  expect(onRemoved).not.toHaveBeenCalled()
  broken.mockImplementation(real)
  await press('Sign out and remove them')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  expect(await listAllEntries()).toEqual([])
})
