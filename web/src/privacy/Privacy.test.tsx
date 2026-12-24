import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from '../App'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { testShared } from '../test/testShared'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

const follow = async (name: string) => { await userEvent.click(await screen.findByRole('link', { name })) }
const page = () => screen.findByRole('region', { name: 'Privacy and security' })

test('opens from Settings, jumps to its parts, and goes back there', async () => {
  window.localStorage.setItem('workoutPlanner.introSeen', 'yes')
  window.history.replaceState(null, '', '/#settings')
  const { container } = render(<App />)
  await follow('Privacy and security')
  expect(within(await page()).getByRole('heading', { name: 'Privacy and security' })).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  await userEvent.click(screen.getByRole('button', { name: "What we can't do" }))
  expect(screen.getByRole('heading', { name: "What we can't do" })).toHaveFocus()
  await follow('Done')
  expect(await screen.findByRole('region', { name: 'Settings' })).toBeInTheDocument()
})

test('a new person can read it from the intro, which is still there after', async () => {
  render(<App />)
  await follow('Privacy and security')
  await page()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await follow('Done')
  expect(await screen.findByRole('dialog', { name: 'Welcome to Workout Planner' })).toBeInTheDocument()
})
