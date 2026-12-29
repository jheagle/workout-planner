import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from '../App'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import { writeRecoveryKey } from '../data/key/writeRecoveryKey'
import { deleteAllData } from '../data/store/deleteAllData'
import { readDevice } from '../data/store/readDevice'
import { forgetStore } from '../data/store/userStore'
import { withStore } from '../data/store/withStore'
import { toBase64 } from '../data/sync/toBase64'
import { fakePasskeys } from '../test/fakePasskeys'
import type { FakePasskeys } from '../test/fakePasskeys'

const ACCOUNT = '00000000-0000-4000-8000-000000000900'
type Lock = { iv: string, data: string } | null

let browser: FakePasskeys
let email: string | null
let recovery: Lock
let kept: Array<{ id: string, canUnlock: boolean, createdAt: string, lastUsed: string | null }>
let locks: Lock[]
let refuse: Partial<Record<string, number>>

const server = (url: string, { method = 'GET', body }: RequestInit = {}): Promise<Response> => {
  if (!url.startsWith('/sync/')) return Promise.reject(new Error('Not the sync server'))
  const question = `${method} ${url.slice('/sync'.length)}`
  const sent = typeof body === 'string' ? JSON.parse(body) as { passkey?: { id: string }, lock?: Lock, iv: string, data: string } : undefined
  const status = refuse[question]
  if (status) return Promise.resolve(new Response('{}', { status }))
  switch (question) {
    case 'GET /key': return Promise.resolve(Response.json({ account: ACCOUNT, lock: recovery }))
    case 'POST /key': recovery = sent ? { iv: sent.iv, data: sent.data } : null; break
    case 'POST /passkeys/challenge': return Promise.resolve(Response.json({ challenge: 'Y2hhbGxlbmdl' }))
    case 'GET /passkeys': return Promise.resolve(Response.json({ passkeys: kept }))
    case 'POST /passkeys':
      kept.push({ id: sent?.passkey?.id ?? '', canUnlock: sent?.lock !== null, createdAt: '2026-12-28T12:00:00.000Z', lastUsed: null })
      locks.push(sent?.lock ?? null)
      break
    case 'POST /session':
      email = 'ann@example.com'
      return Promise.resolve(Response.json({ email, account: ACCOUNT, lock: locks[0] ?? null }))
    case 'DELETE /session': email = null; break
    case 'POST /entries': return Promise.resolve(Response.json({ last: 1 }))
    case 'GET /entries?after=0': return Promise.resolve(Response.json({ entries: [], more: false }))
  }
  if (question.startsWith('DELETE /passkeys?id=')) kept = kept.filter(({ id }) => !question.endsWith(id))
  return Promise.resolve(Response.json({ email }))
}
const newDevice = () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  forgetStore()
}

beforeEach(async () => {
  browser = fakePasskeys()
  ;[email, recovery, kept, locks, refuse] = ['ann@example.com', null, [], [], {}]
  window.localStorage.clear()
  window.localStorage.setItem('workoutPlanner.introSeen', 'yes')
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  vi.stubGlobal('fetch', vi.fn(server))
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  window.history.replaceState(null, '', '/#settings')
  newDevice()
  await keepRecoveryKey(await writeRecoveryKey(), {
    find: () => Promise.resolve({ account: ACCOUNT, lock: null }),
    keep: ({ iv, data }) => {
      recovery = { iv: toBase64(iv), data: toBase64(new Uint8Array(data)) }
      return Promise.resolve()
    }
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  forgetStore()
})

const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }

test('add a passkey, sign in with it on a new device, and remove it', async () => {
  const { container, unmount } = render(<App />)
  await press('Add a passkey')
  expect(await screen.findByText(/^Your passkey is ready/)).toHaveAttribute('role', 'status')
  expect(screen.getByText('Added Dec 28, 2026')).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  unmount()

  email = null
  newDevice()
  render(<App />)
  await press('Sign in with a passkey')
  expect(await screen.findByText('Signed in as ann@example.com.')).toBeInTheDocument()
  // It opened the workouts too: no recovery key is asked
  expect(await screen.findByText(/^Your recovery key is set/)).toBeInTheDocument()
  await press('Remove the passkey: Added Dec 28, 2026')
  expect(await screen.findByText(/^Removed\./)).toBeInTheDocument()
  expect(screen.queryByText('Added Dec 28, 2026')).not.toBeInTheDocument()
})

test('on a shared computer it opens the workouts too, and nothing that opens them is stored', async () => {
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_: string, __: LockOptions, work: () => Promise<void>) => work() } })
  const { unmount } = render(<App />)
  await press('Add a passkey')
  await screen.findByText(/^Your passkey is ready/)
  unmount()
  email = null
  newDevice()
  render(<App />)
  await userEvent.click(await screen.findByRole('checkbox', { name: "I'm on a shared computer" }))
  await press('Sign in with a passkey')
  expect(await screen.findByText(/^Your recovery key is set/)).toBeInTheDocument()
  expect(vi.mocked(fetch).mock.calls.some(([, init]) => typeof init?.body === 'string' && init.body.includes('"isShared":true'))).toBe(true)
  expect(await withStore('readonly', readDevice)).toEqual(expect.not.objectContaining({ lock: expect.anything() as unknown }))
  cleanup()
  await deleteAllData()
  Reflect.deleteProperty(navigator, 'locks')
})

test('one that only signs in says so, and a new device asks for the recovery key', async () => {
  browser.gives = 'never'
  const { unmount } = render(<App />)
  await press('Add a passkey')
  expect(await screen.findByText(/^Your passkey signs you in, but can't open your workouts/)).toBeInTheDocument()
  expect(screen.getByText(/^Only signs in/)).toBeInTheDocument()
  unmount()
  email = null
  newDevice()
  render(<App />)
  await press('Sign in with a passkey')
  expect(await screen.findByRole('heading', { name: 'Enter your recovery key' })).toBeInTheDocument()
  // Nothing to lock a new passkey with yet
  expect(screen.queryByRole('button', { name: 'Add a passkey' })).not.toBeInTheDocument()
})

test.each([
  ['NotAllowedError', /^Nothing happened/], ['InvalidStateError', /already\.$/], ['UnknownError', /didn't work this time/]
])('adding: %s says what happened, and it can be tried again', async (name, text) => {
  browser.fails = new DOMException('In English only', name)
  render(<App />)
  await press('Add a passkey')
  expect(await screen.findByText(text)).toHaveAttribute('role', 'alert')
  browser.fails = undefined
  await press('Add a passkey')
  expect(await screen.findByText(/^Your passkey is ready/)).toBeInTheDocument()
  expect(screen.queryByText(text)).not.toBeInTheDocument()
})

test('an error nobody expected can be found in the console', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  const error = new DOMException('From a password manager', 'UnknownError')
  browser.fails = error
  render(<App />)
  await press('Add a passkey')
  expect(await screen.findByText(/password manager/)).toBeInTheDocument()
  expect(warn).toHaveBeenCalledWith(expect.any(String), error)
  warn.mockRestore()
})

test.each([[401, /^This passkey didn't work/], [429, /^Too many tries/], [500, /^Couldn't reach the server/]])(
  'signing in: %i says what to do, and email still works', async (status, text) => {
    email = null
    refuse['POST /session'] = status
    render(<App />)
    await press('Sign in with a passkey')
    expect(await screen.findByText(text)).toHaveAttribute('role', 'alert')
    expect(screen.getByLabelText('Email address')).toBeInTheDocument()
  })

test("a browser that doesn't know passkeys offers none", async () => {
  vi.unstubAllGlobals()
  vi.stubGlobal('fetch', vi.fn(server))
  email = null
  render(<App />)
  expect(await screen.findByLabelText('Email address')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Sign in with a passkey' })).not.toBeInTheDocument()
})
