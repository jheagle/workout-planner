import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { listAllEntries } from '../data/entries/listAllEntries'
import { saveEntry } from '../data/entries/saveEntry'
import { isSharedComputer } from '../data/shared/tabKey'
import { deleteAllData } from '../data/store/deleteAllData'
import { forgetStore } from '../data/store/userStore'
import { useSync } from '../sync/useSync'
import { testEntry } from '../test/testEntry'
import Account from './Account'
import OpenElsewhere from './OpenElsewhere'

const ANN = '00000000-0000-4000-8000-000000000900'
const BO = '00000000-0000-4000-8000-000000000901'
let account: string
let email: string | null
let lock: unknown
let entries: object[]
let refuses: boolean
/** What was sent to sign in. */
let proofs: unknown[]

const server = (url: string, { method = 'GET', body }: RequestInit = {}): Promise<Response> => {
  const { pathname, searchParams } = new URL(url, 'https://a.example')
  const sent = typeof body === 'string' ? JSON.parse(body) as { entries?: object[] } : undefined
  const answer = (value: unknown, status = 200) => Promise.resolve(Response.json(value, { status }))
  if (pathname === '/sync/sign-in') return answer({ request: 'the-request' })
  if (pathname === '/sync/session') {
    if (method === 'POST') {
      proofs.push(sent)
      if (refuses) return answer({ error: 'no' }, 401)
      email = 'ann@example.com'
    }
    if (method === 'DELETE') email = null
    return answer({ email })
  }
  if (!email) return answer({ error: 'Sign in first' }, 401)
  if (pathname === '/sync/account') { email = null; return answer({}) }
  if (pathname === '/sync/key') {
    if (method === 'POST') lock = sent
    return answer({ account, lock })
  }
  if (pathname === '/sync/passphrase') return answer({ account, lock: null })
  if (pathname === '/sync/passkeys') return answer({ passkeys: [] })
  if (refuses) return Promise.reject(new TypeError('Failed to fetch'))
  entries.push(...(sent?.entries ?? []).map((entry, index) => ({ ...entry, place: entries.length + index + 1 })))
  return answer({ entries: entries.slice(Number(searchParams.get('after'))), more: false })
}

const onRemoved = vi.fn()
function Card() {
  const sync = useSync(() => undefined)
  return <Account linkToken={undefined} sync={sync} onRemoved={onRemoved} />
}
const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }
const choice = () => screen.findByRole('checkbox', { name: "I'm on a shared computer" })
const signIn = async () => {
  await userEvent.type(await screen.findByLabelText('Email address'), 'ann@example.com')
  await press('Send me a code')
  await userEvent.type(await screen.findByLabelText('Your code'), 'KTRW-4M7P')
  await press('Sign in')
}
const makeKey = async () => {
  await press('Make my recovery key')
  const key = await waitFor(() => {
    const shown = document.querySelector('.select-all')?.textContent
    if (!shown) throw new Error('No recovery key yet')
    return shown
  })
  await press("I've saved it")
  await userEvent.type(screen.getByLabelText('The first 4 characters'), key.slice(0, 4))
  await userEvent.type(screen.getByLabelText('The last 3 characters'), key.slice(-3))
  await press('Finish')
  await screen.findByText(/^Synced at/)
}
/** Whether the browser would ask before the app is closed. */
const asksBeforeClosing = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))

beforeEach(() => {
  account = ANN
  email = null
  lock = null
  entries = []
  refuses = false
  proofs = []
  onRemoved.mockClear()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  Object.defineProperty(navigator, 'locks', { configurable: true, value: { request: (_: string, __: LockOptions, work: () => Promise<void>) => work() } })
  vi.stubGlobal('fetch', vi.fn(server))
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  window.localStorage.clear()
  window.sessionStorage.clear()
  forgetStore()
})
afterEach(async () => {
  cleanup()
  await deleteAllData()
  Reflect.deleteProperty(navigator, 'locks')
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('sign in on a shared computer, and signing out leaves nothing without asking', async () => {
  const { container } = render(<Card />)
  expect(await choice()).not.toBeChecked()
  await userEvent.click(await choice())
  expect(await axe(container)).toHaveNoViolations()
  await signIn()
  expect(await screen.findByText(/^This is a shared computer, so sign out/)).toBeInTheDocument()
  expect(proofs).toEqual([{ request: 'the-request', code: 'KTRW-4M7P', isShared: true }])
  await makeKey()
  expect(await axe(container)).toHaveNoViolations()
  // Those are for a device of one's own
  expect(screen.queryByRole('button', { name: /passkey|passphrase/i })).not.toBeInTheDocument()

  await saveEntry(testEntry())
  await press('Sign out')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  expect(entries).toHaveLength(1)
  expect([email, isSharedComputer(), window.localStorage.length, window.sessionStorage.length]).toEqual([null, false, 0, 0])
  expect(await listAllEntries()).toEqual([])
})

test('the choice is still there after the app was closed to look at the email', async () => {
  const { unmount } = render(<Card />)
  await userEvent.click(await choice())
  await userEvent.type(await screen.findByLabelText('Email address'), 'ann@example.com')
  await press('Send me a code')
  await screen.findByLabelText('Your code')
  unmount()
  render(<Card />)
  await screen.findByLabelText('Your code')
  expect(await choice()).toBeChecked()
})

test('it warns before closing loses something, and signing out waits for it', async () => {
  render(<Card />)
  await userEvent.click(await choice())
  await signIn()
  await makeKey()
  expect(asksBeforeClosing()).toBe(false)
  refuses = true
  await saveEntry(testEntry())
  expect(await screen.findByText("Closing the app now loses what isn't in your account yet.")).toBeInTheDocument()
  expect(asksBeforeClosing()).toBe(true)
  await press('Sign out')
  expect(await screen.findByText(/^Not everything on this device is in your account yet/)).toBeInTheDocument()
  expect(await listAllEntries()).toHaveLength(1)
  expect(email).toBe('ann@example.com')
})

test("workouts that are here already aren't mixed in or deleted", async () => {
  await saveEntry(testEntry())
  render(<Card />)
  await userEvent.click(await choice())
  await signIn()
  expect(await screen.findByText(/^There are workouts on this computer already/)).toHaveAttribute('role', 'alert')
  expect([proofs, isSharedComputer()]).toEqual([[], false])
  expect(await listAllEntries()).toHaveLength(1)
})

test('a wrong code leaves a usual device', async () => {
  refuses = true
  render(<Card />)
  await userEvent.click(await choice())
  await signIn()
  expect(await screen.findByText(/^That didn't work/)).toBeInTheDocument()
  expect(isSharedComputer()).toBe(false)
  expect(await choice()).toBeChecked()
})

test('deleting the account there says that the workouts go too, and does it', async () => {
  render(<Card />)
  await userEvent.click(await choice())
  await signIn()
  await makeKey()
  await saveEntry(testEntry())
  await press('Delete my account')
  expect(screen.getByText(/^This is a shared computer, so your workouts are deleted/)).toBeInTheDocument()
  await press('Yes, delete my account')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  expect(await listAllEntries()).toEqual([])
})

test("it's still a shared computer after another account deletes what was left", async () => {
  const { unmount } = render(<Card />)
  await userEvent.click(await choice())
  await signIn()
  await makeKey()
  await saveEntry(testEntry())
  await waitFor(() => { expect(entries).toHaveLength(1) })
  unmount()
  account = BO
  lock = null
  render(<Card />)
  await press('Delete them from this device')
  await userEvent.type(await screen.findByRole('textbox'), 'delete')
  await press('Delete everything')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  expect(isSharedComputer()).toBe(true)
  expect(email).toBe('ann@example.com')
  expect(await listAllEntries()).toEqual([])
})

test("they're signed out when the browser can't share again after that", async () => {
  const { unmount } = render(<Card />)
  await userEvent.click(await choice())
  await signIn()
  await makeKey()
  unmount()
  account = BO
  lock = null
  render(<Card />)
  await press('Delete them from this device')
  await userEvent.type(await screen.findByRole('textbox'), 'delete')
  const broken = vi.spyOn(crypto.subtle, 'importKey').mockRejectedValue(new Error('no'))
  await press('Delete everything')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  broken.mockRestore()
  expect([email, isSharedComputer()]).toEqual([null, false])
})

test('when another tab has it open, the page says so', async () => {
  const { container } = render(<OpenElsewhere />)
  expect(screen.getByRole('heading', { name: 'Relevo Fit is open in another tab' })).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
})
