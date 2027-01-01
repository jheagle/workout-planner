import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from '../App'
import { forgetSignInLink } from './useSignInLink'

const TOKEN = 'a'.repeat(43)

/** A made-up server: who is signed in, and what it was asked. */
let account: string | null
let asked: Array<[string, string, unknown]>
let refuse: Partial<Record<string, number>>
let isDown: boolean
/** What the server's answer has when it failed. */
let reference: unknown

const server = (url: string, { method = 'GET', body }: RequestInit = {}): Promise<Response> => {
  if (!url.startsWith('/sync/')) return Promise.reject(new Error('Not the sync server'))
  if (isDown) return Promise.reject(new TypeError('Failed to fetch'))
  const sent = typeof body === 'string' ? JSON.parse(body) as { email?: string } : undefined
  const question = `${method} ${url.slice('/sync'.length)}`
  if (method !== 'GET') asked.push([question, document.location.hash, sent])
  const status = refuse[question]
  if (status) return Promise.resolve(new Response(JSON.stringify({ error: 'In English only', ...status === 500 && { reference } }), { status }))
  if (question === 'POST /sign-in') return Promise.resolve(Response.json({ request: 'the-request' }))
  if (question === 'POST /session') account = 'ann@example.com'
  if (question === 'DELETE /session') account = null
  return Promise.resolve(Response.json({ email: account }))
}

beforeEach(() => {
  account = null
  asked = []
  refuse = {}
  isDown = false
  reference = undefined
  window.localStorage.clear()
  window.localStorage.setItem('workoutPlanner.introSeen', 'yes')
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  vi.stubGlobal('fetch', vi.fn(server))
  window.history.replaceState(null, '', '/#settings')
})
afterEach(() => {
  cleanup()
  act(() => { forgetSignInLink() })
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }
const type = async (label: string, text: string) => { await userEvent.type(await screen.findByLabelText(label), text) }

test('there is nothing about accounts in a build without a server, and nothing is asked', async () => {
  vi.stubEnv('VITE_SYNC_SERVER', '')
  window.history.replaceState(null, '', `/#sign-in=${TOKEN}`)
  render(<App />)
  act(() => { window.location.hash = 'settings' })
  expect(await screen.findByRole('heading', { name: 'Backup' })).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Account' })).not.toBeInTheDocument()
  expect(screen.queryByText('Unfinished test version')).not.toBeInTheDocument()
  expect(vi.mocked(fetch).mock.calls.filter(([url]) => typeof url === 'string' && url.includes('session'))).toEqual([])
})

test('sign in with the emailed code, also after the app was closed meanwhile, and out again', async () => {
  const { container, unmount } = render(<App />)
  await type('Email address', 'ann@example.com')
  expect(await axe(container)).toHaveNoViolations()
  await press('Send me a code')
  expect(await screen.findByLabelText('Your code')).toHaveFocus()
  expect(screen.getByText(/We sent a code to ann@example.com/)).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()
  unmount()

  render(<App />)
  // What a password manager does to it, by itself
  const field = await screen.findByLabelText('Your code')
  fireEvent.change(field, { target: { value: 'ann@example.com' } })
  expect(field).toHaveValue('')
  await type('Your code', 'ktrw-4m7p')
  await press('Sign in')
  expect(await screen.findByText('Signed in as ann@example.com.')).toBeInTheDocument()
  expect(asked).toEqual([
    ['POST /sign-in', '#settings', { email: 'ann@example.com' }],
    ['POST /session', '#settings', { request: 'the-request', code: 'ktrw-4m7p' }]
  ])
  await press('Sign out')
  // The used code isn't waited for any more
  expect(await screen.findByLabelText('Email address')).toBeInTheDocument()
  expect(account).toBeNull()
})

test('it says that this is an unfinished test version, before and after signing in', async () => {
  const { unmount } = render(<App />)
  await screen.findByLabelText('Email address')
  expect(screen.getByRole('note')).toHaveTextContent(/^Unfinished test version.*Don't enter anything confidential/)
  unmount()
  account = 'ann@example.com'
  render(<App />)
  await screen.findByText('Signed in as ann@example.com.')
  expect(screen.getByRole('note')).toBeInTheDocument()
})

test('a code is not waited for longer than it works', async () => {
  window.localStorage.setItem('workoutPlanner.signIn', JSON.stringify({ email: 'ann@example.com', request: 'old', asked: Date.now() - 15 * 60_000 }))
  render(<App />)
  expect(await screen.findByLabelText('Email address')).toBeInTheDocument()
})

test.each([[400, "This doesn't look like an email address."], [429, 'Too many tries. Wait a while, then try again.'], [500, "Couldn't reach the server. The rest of the app works without it."]])(
  'asking for a code: %i says what to do, and it can be tried again', async (status, text) => {
    refuse['POST /sign-in'] = status
    render(<App />)
    await type('Email address', 'ann@example.com')
    await press('Send me a code')
    expect(await screen.findByText(text)).toHaveAttribute('role', 'alert')
    refuse = {}
    await press('Send me a code')
    expect(await screen.findByLabelText('Your code')).toBeInTheDocument()
    expect(screen.queryByText(text)).not.toBeInTheDocument()
  })

test('a wrong code can be typed again, or another one asked for', async () => {
  refuse['POST /session'] = 401
  render(<App />)
  await type('Email address', 'ann@example.com')
  await press('Send me a code')
  await type('Your code', 'BBBB')
  await press('Sign in')
  expect(await screen.findByText(/^That didn't work/)).toBeInTheDocument()
  expect(screen.getByLabelText('Your code')).toHaveValue('BBBB')
  await press('Send another code')
  expect(await screen.findByLabelText('Email address')).toHaveValue('ann@example.com')
})

test('a link signs in only after a tap, and leaves the address at once', async () => {
  window.history.replaceState(null, '', `/#sign-in=${TOKEN}`)
  const { container } = render(<StrictMode><App /></StrictMode>)
  expect(await screen.findByText('You opened a sign-in link. Tap the button to finish.')).toBeInTheDocument()
  expect(window.location.hash).toBe('#settings')
  expect(asked).toEqual([])
  expect(await axe(container)).toHaveNoViolations()
  await press('Sign in')
  expect(await screen.findByText('Signed in as ann@example.com.')).toBeInTheDocument()
  expect(asked).toEqual([['POST /session', '#settings', { token: TOKEN }]])
})

test('a link opened while someone else is signed in says so, and can be left', async () => {
  account = 'bo@example.com'
  render(<App />)
  await screen.findByText('Signed in as bo@example.com.')
  act(() => {
    window.history.replaceState(null, '', `/#sign-in=${TOKEN}`)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  })
  expect(await screen.findByText(/signed in as bo@example.com now/)).toBeInTheDocument()
  await press('Not now')
  expect(await screen.findByText('Signed in as bo@example.com.')).toBeInTheDocument()
  expect(asked).toEqual([])
})

test('without a connection it says so, and tries again', async () => {
  isDown = true
  render(<App />)
  expect(await screen.findByText(/^Couldn't reach the server/)).toBeInTheDocument()
  expect(screen.queryByLabelText('Email address')).not.toBeInTheDocument()
  isDown = false
  await press('Try again')
  await waitFor(() => { expect(screen.getByLabelText('Email address')).toBeInTheDocument() })
})

test('when our server failed it says so with the reference, and only with what looks like one', async () => {
  reference = '7F3-K2Q'
  refuse['GET /session'] = 500
  refuse['POST /sign-in'] = 500
  render(<App />)
  expect(await screen.findByText(/^Something went wrong on our server.* tell us this reference: 7F3-K2Q\.$/)).toBeInTheDocument()
  refuse['GET /session'] = undefined
  await press('Try again')
  await type('Email address', 'ann@example.com')
  await press('Send me a code')
  expect(await screen.findByText(/this reference: 7F3-K2Q\.$/)).toBeInTheDocument()
  reference = 'call us at example.com'
  await press('Send me a code')
  expect(await screen.findByText(/^Couldn't reach the server/)).toBeInTheDocument()
})
