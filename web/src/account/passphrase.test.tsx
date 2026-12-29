import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import type { KeyServer, PassphraseLock, PassphraseServer } from '../data/key/types'
import { writeRecoveryKey } from '../data/key/writeRecoveryKey'
import type { PasskeyServer } from '../data/passkey/types'
import type { Sealed } from '../data/store/types'
import { forgetStore } from '../data/store/userStore'
import { ServerRefusal } from '../data/sync/askServer'
import { fakePasskeys } from '../test/fakePasskeys'
import Passkeys from './Passkeys'
import RecoveryKey from './RecoveryKey'

// The real cost takes most of a second each time
vi.mock('../data/key/passphrase', async load => ({ ...await load<object>(), COST: { memory: 64, passes: 2 } }))

const ACCOUNT = '00000000-0000-4000-8000-000000000900'
const GOOD = 'lamp river seven biscuit'
let recovery: Sealed | null
let lock: PassphraseLock | null
let recoveryKey: string

const keys: KeyServer = {
  find: () => Promise.resolve({ account: ACCOUNT, lock: recovery }),
  keep: kept => { recovery = kept; return Promise.resolve() }
}
const passphrases: PassphraseServer = {
  find: () => Promise.resolve({ account: ACCOUNT, lock }),
  keep: kept => { lock = kept; return Promise.resolve() },
  forget: () => { lock = null; return Promise.resolve() }
}
/** The passkeys of an account: for each, whether it can open the workouts. */
const passkeysThat = (...canUnlock: boolean[]): PasskeyServer => ({
  challenge: () => Promise.reject(new Error('Not asked here')),
  signIn: () => Promise.reject(new Error('Not asked here')),
  add: () => Promise.resolve(),
  list: () => Promise.resolve(canUnlock.map((can, index) => ({ id: String(index), canUnlock: can, createdAt: new Date('2026-12-28T12:00:00Z'), lastUsed: null }))),
  remove: () => Promise.resolve()
})
const settings = (server: PasskeyServer, more = passphrases) => <Passkeys email="ann@example.com" server={server} keys={keys} passphrases={more} />
const newDevice = () => {
  cleanup()
  vi.stubGlobal('indexedDB', new IDBFactory())
  forgetStore()
}

beforeEach(async () => {
  ;[recovery, lock] = [null, null]
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  newDevice()
  fakePasskeys()
  recoveryKey = await writeRecoveryKey()
  await keepRecoveryKey(recoveryKey, keys)
})
afterEach(() => {
  newDevice()
  vi.unstubAllGlobals()
})

const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }
/** The names a password manager finds in the page's forms, each before its passphrase. */
const names = () => [...document.querySelectorAll('form')].map(form => {
  const [name, passphrase] = form.querySelectorAll('input')
  return [name?.autocomplete, name?.value, passphrase?.autocomplete]
})
const set = async (text: string) => {
  await userEvent.type(await screen.findByLabelText('New passphrase'), text)
  await press('Save my passphrase')
}

test('set one, open the workouts with it on a new device, change it, and remove it', async () => {
  const { container } = render(settings(passkeysThat(false)))
  await press('Set a passphrase')
  const field = screen.getByLabelText('New passphrase')
  expect(names()).toEqual([['username', 'ann@example.com', 'new-password']])
  expect(field).toHaveAttribute('type', 'password')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Show what I type' }))
  expect(field).toHaveAttribute('type', 'text')
  expect(await axe(container)).toHaveNoViolations()
  await set('too short')
  expect(await screen.findByText('This is too short. Use at least 15 characters.')).toHaveAttribute('role', 'alert')
  expect(lock).toBeNull()
  // What was typed is still there, to go on with
  expect(field).toHaveValue('too short')
  await userEvent.clear(field)
  await set(GOOD)
  expect(await screen.findByText(/^Your passphrase is set/)).toHaveAttribute('role', 'status')
  expect(lock).not.toBeNull()

  newDevice()
  const onReady = vi.fn()
  const { container: second } = render(<RecoveryKey email="ann@example.com" server={keys} passphrases={passphrases} onReady={onReady} onRemoved={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Enter your passphrase' })
  expect(await axe(second)).toHaveNoViolations()
  await userEvent.type(screen.getByLabelText('Passphrase'), GOOD.toUpperCase())
  await press('Open my workouts')
  expect(await screen.findByText(/^This isn't the passphrase/)).toHaveAttribute('role', 'alert')
  expect(onReady).not.toHaveBeenCalled()
  await userEvent.clear(screen.getByLabelText('Passphrase'))
  await userEvent.type(screen.getByLabelText('Passphrase'), GOOD)
  await press('Open my workouts')
  expect(await screen.findByText(/^Your recovery key is set/)).toBeInTheDocument()
  expect(onReady).toHaveBeenCalledOnce()

  cleanup()
  render(settings(passkeysThat(false)))
  const before = lock
  await press('Change it')
  await set('another one that is long')
  await screen.findByText(/^Your passphrase is set/)
  expect(lock).not.toEqual(before)
  await press('Remove it')
  expect(await screen.findByText(/^Removed\. A new device/)).toBeInTheDocument()
  expect(lock).toBeNull()
})

test('the recovery key still works for someone with a passphrase, and they can go back', async () => {
  render(settings(passkeysThat(false)))
  await press('Set a passphrase')
  await set(GOOD)
  await screen.findByText(/^Your passphrase is set/)
  newDevice()
  render(<RecoveryKey email="ann@example.com" server={keys} passphrases={passphrases} onRemoved={vi.fn()} />)
  await screen.findByLabelText('Passphrase')
  expect(names()).toEqual([['username', 'ann@example.com', 'current-password']])
  await press('Use my recovery key instead')
  await press('Use my passphrase instead')
  await press('Use my recovery key instead')
  await userEvent.type(screen.getByLabelText('Recovery key'), recoveryKey)
  await press('Open my workouts')
  expect(await screen.findByText(/^Your recovery key is set/)).toBeInTheDocument()
})

test.each([
  ['no passkey yet', []], ['one that opens the workouts', [true]], ['one of each', [false, true]], ['only one that signs in', [false]]
])('%s: a passphrase is offered', async (_, passkeys) => {
  render(settings(passkeysThat(...passkeys)))
  expect(await screen.findByRole('button', { name: 'Set a passphrase' })).toBeInTheDocument()
})

test('a suggested one is filled in and shown, and opens the workouts on a new device', async () => {
  const { container } = render(settings(passkeysThat(false)))
  await press('Set a passphrase')
  await press('Suggest one')
  const field = screen.getByLabelText<HTMLInputElement>('New passphrase')
  const first = field.value
  expect(first.split(' ')).toHaveLength(6)
  // Still a password: a password manager offers to save it
  expect(field).toHaveAttribute('type', 'password')
  expect(screen.getByText(first)).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('no'))
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator) as Navigator, { clipboard: { writeText } }))
  await press('Copy it')
  expect(await screen.findByText(/^Copied/)).toBeInTheDocument()
  expect(writeText).toHaveBeenCalledWith(first)
  await press('Copy it')
  expect(await screen.findByText(/^Couldn't copy by itself/)).toBeInTheDocument()
  await press('Suggest another')
  expect(screen.queryByText(/^Couldn't copy by itself/)).not.toBeInTheDocument()
  expect(field.value).not.toBe(first)
  expect(screen.queryByText(first)).not.toBeInTheDocument()
  // What's shown is always what's saved
  const words = field.value
  await userEvent.type(field, 'x')
  expect(screen.queryByText(words)).not.toBeInTheDocument()
  await userEvent.type(field, '{Backspace}')
  await press('Save my passphrase')
  await screen.findByText(/^Your passphrase is set/)
  expect(screen.queryByText(words)).not.toBeInTheDocument()

  newDevice()
  render(<RecoveryKey email="ann@example.com" server={keys} passphrases={passphrases} onRemoved={vi.fn()} />)
  await userEvent.type(await screen.findByLabelText('Passphrase'), words)
  await press('Open my workouts')
  expect(await screen.findByText(/^Your recovery key is set/)).toBeInTheDocument()
})

test('one that was set before can be removed', async () => {
  lock = { salt: new Uint8Array(16), memory: 64, passes: 2, iv: new Uint8Array(12), data: new ArrayBuffer(48) }
  render(settings(passkeysThat(true)))
  expect(await screen.findByText(/^You have a passphrase/)).toBeInTheDocument()
  await press('Remove it')
  expect(await screen.findByText(/^Removed\. A new device/)).toBeInTheDocument()
})

test.each([
  [new ServerRefusal(401, 'Sign in first'), /^You're not signed in any more/], [new TypeError('Failed to fetch'), /^Couldn't reach the server/], [new Error('Storage'), /^That didn't work/]
])('saving fails with %s: it says so, and keeps what was typed', async (error, text) => {
  render(settings(passkeysThat(false), { ...passphrases, keep: () => Promise.reject(error) }))
  await press('Set a passphrase')
  await set(GOOD)
  expect(await screen.findByText(text)).toHaveAttribute('role', 'alert')
  expect(screen.getByLabelText('New passphrase')).toHaveValue(GOOD)
})

test("when the server doesn't say whether there's one, a new device asks for the recovery key", async () => {
  newDevice()
  render(<RecoveryKey email="ann@example.com" server={keys} passphrases={{ ...passphrases, find: () => Promise.reject(new TypeError('Failed to fetch')) }} onRemoved={vi.fn()} />)
  expect(await screen.findByRole('heading', { name: 'Enter your recovery key' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Use my passphrase instead' })).not.toBeInTheDocument()
})
