import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { saveEntry } from '../data/entries/saveEntry'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import type { KeyServer, PassphraseServer } from '../data/key/types'
import { writeRecoveryKey } from '../data/key/writeRecoveryKey'
import type { Sealed } from '../data/store/types'
import { forgetStore, userStore } from '../data/store/userStore'
import { ServerRefusal } from '../data/sync/askServer'
import { hasAccountKey } from '../data/sync/syncAccount'
import { testEntry } from '../test/testEntry'
import RecoveryKey from './RecoveryKey'

const ACCOUNT = '00000000-0000-4000-8000-000000000900'
const WORKOUT = '00000000-0000-4000-8000-000000000001'
const READY = /^Your recovery key is set/

let kept: Sealed | null
const server: KeyServer = {
  find: () => Promise.resolve({ account: ACCOUNT, lock: kept }),
  keep: lock => {
    if (kept) return Promise.reject(new ServerRefusal(409, 'This account has a key already'))
    kept = lock
    return Promise.resolve()
  }
}
/** An account without a passphrase. */
const none: PassphraseServer = { find: () => Promise.resolve({ account: ACCOUNT, lock: null }), keep: () => Promise.resolve(), forget: () => Promise.resolve() }
const newDevice = () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  forgetStore()
}
/** The account's key, made on another device. */
const madeElsewhere = async (): Promise<string> => {
  const recoveryKey = await writeRecoveryKey()
  await keepRecoveryKey(recoveryKey, server)
  newDevice()
  return recoveryKey
}

beforeEach(() => {
  kept = null
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  newDevice()
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  forgetStore()
})

const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }
const field = (name: string) => screen.getByRole('textbox', { name })
const fill = async (name: string, text: string) => { await userEvent.clear(field(name)); await userEvent.type(field(name), text) }
const START = 'The first 4 characters'
const END = 'The last 3 characters'
/** Make a key and say it's saved. */
const make = async (): Promise<string> => {
  await press('Make my recovery key')
  const shown = await screen.findByText(/^([0-9A-Z]{4}-){13}[0-9A-Z]{3}$/)
  expect(shown).toHaveFocus()
  const recoveryKey = shown.textContent
  await press("I've saved it")
  return recoveryKey
}

test('the first device shows a key, and keeps it only once its start and end are typed back', async () => {
  const { container } = render(<RecoveryKey email="ann@example.com" server={server} passphrases={none} onRemoved={vi.fn()} />)
  expect(await screen.findByText(/^Nobody can make it again if you lose it/)).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  const recoveryKey = await make()
  // Hidden while it's checked
  expect(container).not.toHaveTextContent(recoveryKey)
  expect(field(START)).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()

  await fill(START, recoveryKey.slice(0, 4))
  await fill(END, 'UUU')
  await press('Finish')
  expect(await screen.findByText(/^That isn't the same/)).toHaveAttribute('role', 'alert')
  expect(kept).toBeNull()
  // The same one again, not another
  await press('Show the key again')
  expect(screen.getByText(recoveryKey)).toBeInTheDocument()
  expect(screen.queryByText(/^That isn't the same/)).not.toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  await press("I've saved it")
  await fill(START, recoveryKey.slice(0, 4).toLowerCase())
  await fill(END, recoveryKey.slice(-3))
  await press('Finish')
  expect(await screen.findByText(READY)).toBeInTheDocument()
  expect(kept).not.toBeNull()

  cleanup()
  render(<RecoveryKey email="ann@example.com" server={server} passphrases={none} onRemoved={vi.fn()} />)
  expect(await screen.findByText(READY)).toBeInTheDocument()
})

test('copies the key, or says to do it by hand', async () => {
  const user = userEvent.setup()
  render(<RecoveryKey email="ann@example.com" server={server} passphrases={none} onRemoved={vi.fn()} />)
  await user.click(await screen.findByRole('button', { name: 'Make my recovery key' }))
  const shown = await screen.findByText(/^([0-9A-Z]{4}-){13}/)
  await user.click(screen.getByRole('button', { name: 'Copy it' }))
  expect(await screen.findByText('Copied. Now paste it where you keep it.')).toBeInTheDocument()
  expect(await navigator.clipboard.readText()).toBe(shown.textContent)
  vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('Not allowed'))
  await user.click(screen.getByRole('button', { name: 'Copy it' }))
  expect(await screen.findByText(/^Couldn't copy by itself/)).toBeInTheDocument()
})

test('another device asks for the key, and can go on logging right after', async () => {
  const recoveryKey = await madeElsewhere()
  await (await userStore()).save([{ table: 'workouts', put: { _id: WORKOUT } }])
  const { container } = render(<RecoveryKey email="ann@example.com" server={server} passphrases={none} onRemoved={vi.fn()} />)
  await screen.findByRole('heading', { name: 'Enter your recovery key' })
  expect(await axe(container)).toHaveNoViolations()
  await fill('Recovery key', await writeRecoveryKey())
  await press('Open my workouts')
  expect(await screen.findByText(/^This isn't the recovery key of this account/)).toHaveAttribute('role', 'alert')
  await fill('Recovery key', recoveryKey.toLowerCase().replaceAll('-', ' '))
  await press('Open my workouts')
  expect(await screen.findByText(READY)).toBeInTheDocument()
  const store = await userStore()
  await store.save([{ table: 'workouts', put: { _id: ACCOUNT } }])
  expect(store.read('workouts')).toHaveLength(2)
})

const finish = async (recoveryKey: string) => {
  await fill(START, recoveryKey.slice(0, 4))
  await fill(END, recoveryKey.slice(-3))
  await press('Finish')
}

test('when the answer gets lost, Finish again is enough', async () => {
  const keep = vi.fn(server.keep).mockImplementationOnce(async lock => {
    await server.keep(lock)
    throw new TypeError('Failed to fetch')
  })
  render(<RecoveryKey email="ann@example.com" server={{ ...server, keep }} passphrases={none} onRemoved={vi.fn()} />)
  await finish(await make())
  expect(await screen.findByText(/^Couldn't reach the server/)).toBeInTheDocument()
  await press('Finish')
  expect(await screen.findByText(READY)).toBeInTheDocument()
})

test('when another device was first, it says so and asks for that key', async () => {
  render(<RecoveryKey email="ann@example.com" server={server} passphrases={none} onRemoved={vi.fn()} />)
  const recoveryKey = await make()
  const here = indexedDB
  const other = await madeElsewhere()
  vi.stubGlobal('indexedDB', here)
  forgetStore()
  await finish(recoveryKey)
  expect(await screen.findByText(/^Another device made a recovery key/)).toHaveAttribute('role', 'alert')
  await fill('Recovery key', other)
  await press('Open my workouts')
  expect(await screen.findByText(READY)).toBeInTheDocument()
})

test("another account's data is left alone, and can be deleted here to go on with this one", async () => {
  const onRemoved = vi.fn()
  await keepRecoveryKey(await writeRecoveryKey(), server)
  render(<RecoveryKey email="ann@example.com" server={{ ...server, find: () => Promise.resolve({ account: WORKOUT, lock: null }) }} passphrases={none} onRemoved={onRemoved} />)
  expect(await screen.findByText(/^The workouts on this device belong to another account/)).toBeInTheDocument()
  // Nothing was logged here yet
  expect(screen.queryByText(/^Some of them were never synced/)).not.toBeInTheDocument()
  await press('Delete them from this device')
  await press('Cancel')
  expect(await hasAccountKey()).toBe(true)
  await press('Delete them from this device')
  await userEvent.type(screen.getByRole('textbox'), 'delete')
  await press('Delete everything')
  await waitFor(() => { expect(onRemoved).toHaveBeenCalledOnce() })
  expect(await hasAccountKey()).toBe(false)
})

test("another account's workouts that were never synced are said to be the only copy", async () => {
  await keepRecoveryKey(await writeRecoveryKey(), server)
  await saveEntry(testEntry())
  const { container } = render(<RecoveryKey email="ann@example.com" server={{ ...server, find: () => Promise.resolve({ account: WORKOUT, lock: null }) }} passphrases={none} onRemoved={vi.fn()} />)
  expect(await screen.findByText(/^Some of them were never synced/)).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
})

test('without a connection it can be tried again, and it says when the sign-in is over', async () => {
  const find = vi.fn(server.find).mockRejectedValueOnce(new TypeError('Failed to fetch')).mockRejectedValueOnce(new ServerRefusal(401, 'Sign in first'))
  const unsure = { ...server, find }
  render(<RecoveryKey email="ann@example.com" server={unsure} passphrases={none} onRemoved={vi.fn()} />)
  expect(await screen.findByText(/^Couldn't reach the server/)).toBeInTheDocument()
  await press('Try again')
  expect(await screen.findByText(/^You're not signed in any more/)).toBeInTheDocument()
  await press('Try again')
  await waitFor(() => { expect(screen.getByRole('button', { name: 'Make my recovery key' })).toBeInTheDocument() })
})
