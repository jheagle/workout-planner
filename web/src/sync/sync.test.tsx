import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from '../App'
import { localDate } from '../../../core/src/dates/localDate'
import { saveEntry } from '../data/entries/saveEntry'
import { joinAccount } from '../data/key/joinAccount'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import { keyServer } from '../data/key/keyServer'
import { writeRecoveryKey } from '../data/key/writeRecoveryKey'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { forgetStore } from '../data/store/userStore'
import { syncAccount } from '../data/sync/syncAccount'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

type Lock = { iv: string, data: string }
type Entry = Lock & { place: number, device: string, number: number }
type Body = Lock & { entries: Array<Omit<Entry, 'place'>> }

const ANN = '00000000-0000-4000-8000-000000000900'
const BO = '00000000-0000-4000-8000-000000000901'
let account: string
let locks: Map<string, Lock>
let entries: Entry[]
let isDown: boolean
let isSignedIn: boolean

const server = (url: string, { method = 'GET', body }: RequestInit = {}): Promise<Response> => {
  if (isDown) return Promise.reject(new TypeError('Failed to fetch'))
  const { pathname, searchParams } = new URL(url, 'https://a.example')
  const sent = typeof body === 'string' ? JSON.parse(body) as Body : undefined
  if (pathname === '/sync/session') return Promise.resolve(Response.json({ email: isSignedIn ? 'ann@example.com' : null }))
  if (!isSignedIn) return Promise.resolve(Response.json({ error: 'Sign in first' }, { status: 401 }))
  if (pathname === '/sync/account' && method === 'DELETE') {
    locks.delete(account)
    entries = []
    isSignedIn = false
    return Promise.resolve(Response.json({}))
  }
  if (pathname === '/sync/key') {
    if (method === 'POST' && sent) locks.set(account, sent)
    return Promise.resolve(Response.json({ account, lock: locks.get(account) ?? null }))
  }
  if (sent) entries.push(...sent.entries.map((entry, index) => ({ ...entry, place: entries.length + index + 1 })))
  return Promise.resolve(Response.json({ entries: entries.slice(Number(searchParams.get('after'))), more: false }))
}

const takePhone = (phone = new IDBFactory()): IDBFactory => {
  vi.stubGlobal('indexedDB', phone)
  forgetStore()
  return phone
}
/** Another phone of the same account, that logged something. */
const logElsewhere = async (recoveryKey: string): Promise<void> => {
  const here = indexedDB
  takePhone()
  await joinAccount(recoveryKey, keyServer('/sync'))
  await saveEntry(testEntry({ date: localDate(), sets: 4, reps: 6 }))
  await syncAccount('/sync', () => undefined)
  takePhone(here)
}

beforeEach(() => {
  account = ANN
  locks = new Map()
  entries = []
  isDown = false
  isSignedIn = true
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.stubGlobal('fetch', vi.fn(server))
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
  window.localStorage.clear()
  window.localStorage.setItem('workoutPlanner.introSeen', 'yes')
  window.history.replaceState(null, '', '/')
  takePhone()
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  forgetStore()
})

const goTo = (hash: string) => { act(() => { window.location.hash = hash; window.dispatchEvent(new HashChangeEvent('hashchange')) }) }
const card = () => within(screen.getByRole('region', { name: 'Account' }))

test("what another phone logged shows up on Today by itself, and doesn't touch the form", async () => {
  const recoveryKey = await writeRecoveryKey()
  await keepRecoveryKey(recoveryKey, keyServer('/sync'))
  render(<App />)
  await userEvent.click(await screen.findByRole('combobox', { name: 'Exercise' }))
  await userEvent.click(screen.getByRole('option', { name: 'Bench Press' }))
  await userEvent.type(screen.getByRole('textbox', { name: /^Reps/ }), '7')
  const typed = screen.getByRole<HTMLInputElement>('textbox', { name: /^Reps/ }).value

  await logElsewhere(recoveryKey)
  expect(screen.queryByText(/4 x 6/)).not.toBeInTheDocument()
  act(() => { window.dispatchEvent(new Event('online')) })
  expect((await screen.findAllByText(/4 x 6/)).length).toBeGreaterThan(0)
  expect(screen.getByRole('textbox', { name: /^Reps/ })).toHaveValue(typed)
})

test('a set logged here goes to the account by itself, and Settings says so', async () => {
  await keepRecoveryKey(await writeRecoveryKey(), keyServer('/sync'))
  const { container } = render(<App />)
  goTo('settings')
  expect(await card().findByText(/^Synced at/)).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  // This browser doesn't tell what the connection is
  expect(card().queryByRole('checkbox')).not.toBeInTheDocument()
  await saveEntry(testEntry())
  await waitFor(() => { expect(entries).toHaveLength(1) }, { timeout: 4000 })

  isDown = true
  await userEvent.click(card().getByRole('button', { name: 'Sync now' }))
  expect(await card().findByText(/^Couldn't reach the server\. Everything is saved/)).toBeInTheDocument()
  isDown = false
  await userEvent.click(card().getByRole('button', { name: 'Sync now' }))
  expect(await card().findByText(/^Synced at/)).toBeInTheDocument()
})

test('nothing is sent before there is a key, and it starts once there is', async () => {
  await saveEntry(testEntry())
  render(<App />)
  goTo('settings')
  await userEvent.click(await screen.findByRole('button', { name: 'Make my recovery key' }))
  expect(card().getByText('Your workouts are still only on this phone.')).toBeInTheDocument()
  const key = (await screen.findByText(/^([0-9A-Z]{4}-){13}/)).textContent
  await userEvent.click(screen.getByRole('button', { name: "I've saved it" }))
  await userEvent.type(screen.getByLabelText('The first 4 characters'), key.slice(0, 4))
  await userEvent.type(screen.getByLabelText('The last 3 characters'), key.slice(-3))
  expect(entries).toEqual([])
  await userEvent.click(screen.getByRole('button', { name: 'Finish' }))
  expect(await card().findByText(/^Synced at/)).toBeInTheDocument()
  expect(entries).toHaveLength(1)
})

test("someone else signed in here gets nothing of this person's workouts", async () => {
  await keepRecoveryKey(await writeRecoveryKey(), keyServer('/sync'))
  await saveEntry(testEntry())
  account = BO
  expect(await syncAccount('/sync', () => undefined)).toBe(false)
  render(<App />)
  goTo('settings')
  expect(await screen.findByText(/^The workouts on this device belong to another account/)).toBeInTheDocument()
  expect(entries).toEqual([])
})

test('deleting the account keeps the workouts here, and they can go to a new account', async () => {
  await keepRecoveryKey(await writeRecoveryKey(), keyServer('/sync'))
  await saveEntry(testEntry({ date: localDate(), sets: 4, reps: 6 }))
  const { container } = render(<App />)
  goTo('settings')
  await card().findByText(/^Synced at/)
  expect(entries).toHaveLength(1)
  await userEvent.click(card().getByRole('button', { name: 'Delete my account' }))
  expect(card().getByRole('heading', { name: 'Delete your account?' })).toHaveFocus()
  expect(card().queryByText(/^This device may not have everything/)).not.toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.click(card().getByRole('button', { name: 'Keep my account' }))
  expect(entries).toHaveLength(1)

  isDown = true
  await userEvent.click(card().getByRole('button', { name: 'Delete my account' }))
  await userEvent.click(card().getByRole('button', { name: 'Yes, delete my account' }))
  expect(await card().findByText(/^Couldn't reach the server\. The rest/)).toBeInTheDocument()
  isDown = false
  await userEvent.click(card().getByRole('button', { name: 'Yes, delete my account' }))
  expect(await card().findByText(/^Your account is deleted/)).toBeInTheDocument()
  expect(card().getByLabelText('Email address')).toBeInTheDocument()
  expect(entries).toEqual([])
  cleanup()

  // A new account, with the same device: everything goes there, from the start
  account = BO
  isSignedIn = true
  await keepRecoveryKey(await writeRecoveryKey(), keyServer('/sync'))
  expect(await syncAccount('/sync', () => undefined)).toBe(true)
  expect(entries).toHaveLength(1)
  render(<App />)
  expect((await screen.findAllByText(/4 x 6/)).length).toBeGreaterThan(0)
})

test('it warns before deleting when this device may not have everything', async () => {
  locks.set(ANN, { iv: '', data: '' })
  render(<App />)
  goTo('settings')
  await userEvent.click(await screen.findByRole('button', { name: 'Delete my account' }))
  expect(card().getByText(/^This device may not have everything/)).toBeInTheDocument()
})

test('the privacy page and the intro tell about accounts only in a build that has them', async () => {
  render(<App />)
  goTo('privacy')
  expect(await screen.findByText(/^With an account, our server knows your email address/)).toBeInTheDocument()
  expect(screen.queryByText(/There's no account/)).not.toBeInTheDocument()
  cleanup()
  vi.stubEnv('VITE_SYNC_SERVER', '')
  render(<App />)
  expect(await screen.findByText(/There's no account/)).toBeInTheDocument()
  expect(screen.queryByText(/our server/)).not.toBeInTheDocument()
})
