import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { readProblems } from '../data/problems/readProblems'
import ProblemScreen from './ProblemScreen'

beforeEach(() => { window.localStorage.clear() })
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const Broken = (): ReactNode => { throw new RangeError('80 kg') }

test('shows the app while it works', () => {
  render(<ProblemScreen><p>The app</p></ProblemScreen>)
  expect(screen.getByText('The app')).toBeInTheDocument()
})

test('says what to do when a screen can\'t be drawn, and notes it', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const { container } = render(<ProblemScreen><Broken /></ProblemScreen>)
  expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
  expect(screen.getByRole('button', { name: 'Open the app again' })).toBeInTheDocument()
  expect(readProblems()).toMatchObject([{ kind: 'RangeError', times: 1 }])
  expect(await axe(container)).toHaveNoViolations()
})
