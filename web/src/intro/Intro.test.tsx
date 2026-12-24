import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import App from '../App'
import { saveEntry } from '../data/entries/saveEntry'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const step = (name: string) => screen.findByRole('dialog', { name })

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
  // jsdom doesn't lay anything out
  Element.prototype.scrollIntoView = vi.fn()
  window.localStorage.clear()
  window.history.replaceState(null, '', '/')
})
afterEach(cleanup)

test('shows a new person around, points at each part, and never comes back by itself', async () => {
  render(<App />)
  const dialog = await step('Welcome to Workout Planner')
  expect(await axe(dialog)).toHaveNoViolations()
  await press("I'm new: show me around")
  await step('Before you start')
  await userEvent.click(screen.getByRole('radio', { name: /^lbs/ }))
  expect(readPreferredUnit()).toBe('lbs')
  expect(screen.queryByTestId('spotlight')).not.toBeInTheDocument()
  for (const name of ['Log as you go', 'Three screens', 'Settings']) {
    await press('Next')
    expect(await axe(await step(name))).toHaveNoViolations()
    expect(screen.getByRole('heading', { name })).toHaveFocus()
    expect(await screen.findByTestId('spotlight')).toBeInTheDocument()
  }
  await press('Start logging')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  cleanup()
  render(<App />)
  await screen.findByText('Nothing logged today yet.')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('someone who used it before can go straight to putting a backup back', async () => {
  render(<App />)
  await step('Welcome to Workout Planner')
  await press("I've used it before")
  await step('Welcome back')
  await press('Put back a backup')
  expect(await screen.findByLabelText(/^Put back a backup/)).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test("someone with workouts here isn't asked, and can open the tour from Settings", async () => {
  await saveEntry(testEntry())
  window.history.replaceState(null, '', '/#settings')
  render(<App />)
  await screen.findByText('Nothing logged today yet.')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await press('Show the tour')
  await step('Welcome to Workout Planner')
  await press('Skip')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(window.location.hash).toBe('#today')
})
