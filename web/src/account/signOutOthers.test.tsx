import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import SignOutOthers from './SignOutOthers'

let status: number
let asked: string[]
beforeEach(() => {
  [status, asked] = [200, []]
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  vi.stubGlobal('fetch', vi.fn((url: string, { method = 'GET' }: RequestInit = {}) => {
    asked.push(`${method} ${url}`)
    return status ? Promise.resolve(Response.json({}, { status })) : Promise.reject(new TypeError('Failed to fetch'))
  }))
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const press = async (name: string) => { await userEvent.click(await screen.findByRole('button', { name })) }

test('it says what it does before anything is sent, and only a second tap signs them out', async () => {
  const { container } = render(<SignOutOthers />)
  await press('Sign out my other devices')
  expect(screen.getByRole('heading', { name: 'Sign out your other devices?' })).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  await press('Not now')
  expect(asked).toEqual([])
  await press('Sign out my other devices')
  await press('Yes, sign them out')
  expect(await screen.findByText('Your other devices are signed out.')).toHaveAttribute('role', 'status')
  expect(asked).toEqual(['DELETE /sync/session/others'])
  expect(screen.getByRole('button', { name: 'Sign out my other devices' })).toBeInTheDocument()
})

test.each([[401, /^You're not signed in any more/], [500, /^Couldn't reach the server/], [0, /^Couldn't reach the server/]])(
  'when it fails with %s, it says so and stays open to try again', async (failure, text) => {
    status = failure
    render(<SignOutOthers />)
    await press('Sign out my other devices')
    await press('Yes, sign them out')
    expect(await screen.findByText(text)).toHaveAttribute('role', 'alert')
    status = 200
    await press('Yes, sign them out')
    expect(await screen.findByText('Your other devices are signed out.')).toBeInTheDocument()
    expect(screen.queryByText(text)).not.toBeInTheDocument()
  })
