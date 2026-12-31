import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { addDays } from '../../../core/src/dates/addDays'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
import { weekdayOf } from '../../../core/src/dates/weekdayOf'
import type { MadePlan } from '../../../core/src/madePlan/types'
import App from '../App'
import { readMadePlan } from '../data/plan/readMadePlan'
import { readPlannedDays } from '../data/plan/readPlannedDays'
import { saveMadePlan } from '../data/plan/saveMadePlan'
import { startMadePlan } from '../data/plan/startMadePlan'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { userStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { formatDay } from '../plan/format/formatDay'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const BENCH = testEntry().exercise_id
const today = localDate()
const inDays = (days: number) => addDays(today, days)
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const planTab = async () => within(await screen.findByRole('region', { name: 'Plan' }))

/** Four weeks with one workout each, on the weekday it starts on. */
const madePlan = (start: DateString, amount = 135): MadePlan => ({
  plan: {
    summary: 'A little more each week.',
    weeks: [1, 2, 3, 4].map(week => ({ week, days: [{ dayOfWeek: weekdayOf(start), exercises: [{ exerciseId: BENCH, equipmentId: 'barbell', sets: 3, reps: 5, weight: { amount, unit: 'lbs' } }] }] }))
  },
  goal: { exerciseId: BENCH, weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 4 },
  schedule: ([['build', 1], ['lighter', 2], ['build', 3], ['test', 4]] as const).map(([kind, week]) => ({ week, startDate: addDays(start, week * 7 - 7), kind })),
  made: inDays(-1),
  madeFrom: `from ${String(amount)}`
})
const waiting = async () => readMadePlan(await userStore())
const weights = async () => (await readPlannedDays(today)).map(({ date, exercises = [] }) => [date, exercises[0]?.weight])
const fourTimes = (from: number, weight: string) => [0, 7, 14, 21].map(days => [inDays(from + days), weight])

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubEnv('VITE_SYNC_SERVER', '/sync')
  vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('Offline'))))
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
  window.localStorage.clear()
  window.localStorage.setItem('workoutPlanner.introSeen', 'yes')
  savePreferredUnit('lbs')
  window.history.replaceState(null, '', '/#plan')
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

test('its weeks open with a tap, and using it plans its workouts', async () => {
  await saveMadePlan({ ...madePlan(today), isExample: true })
  const { container } = render(<App />)
  await screen.findByRole('heading', { name: 'Your plan: Bench Press, 175 lbs in 4 weeks' })
  expect(screen.getByText('Week 1').closest('details')).toHaveAttribute('open')
  expect(screen.getByText('Week 2, lighter').closest('details')).not.toHaveAttribute('open')
  expect(screen.getByText(formatDay(inDays(7)))).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()

  await press('Use this plan')
  expect(await screen.findByRole('heading', { name: `${formatDay(today)}, week 1 (build)` })).toHaveFocus()
  expect(await weights()).toEqual(fourTimes(0, '135'))
  expect(await waiting()).toBeNull()
  // Today offers it right away, and it's still an example everywhere
  expect(await screen.findByText('Planned for today')).toBeInTheDocument()
  expect(screen.getAllByText("Example, don't train with this")).toHaveLength(3)
})

test('with a plan already, it asks before it takes its place', async () => {
  await saveMadePlan(madePlan(inDays(1)))
  await startMadePlan(madePlan(inDays(1)), today)
  await saveMadePlan(madePlan(inDays(2), 140))
  const { container } = render(<App />)
  await userEvent.click(await (await planTab()).findByRole('button', { name: 'Make a new plan' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Use this plan' }))
  expect(screen.getByText(`This takes the place of your plan until ${inDays(22)}. What you logged stays.`)).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()

  await press('Keep the plan I have')
  expect(screen.getByRole('button', { name: 'Use this plan' })).toHaveFocus()
  expect(await weights()).toEqual(fourTimes(1, '135'))

  await press('Use this plan')
  await press('Replace my plan')
  expect(await screen.findByRole('heading', { name: `${formatDay(inDays(2))}, week 1 (build)` })).toHaveFocus()
  expect(await weights()).toEqual(fourTimes(2, '140'))
  expect(screen.getByRole('button', { name: 'Make a new plan' })).toHaveAttribute('aria-expanded', 'false')
})

test('one that waited past its first workout says it moved', async () => {
  await saveMadePlan(madePlan(inDays(-3)))
  render(<App />)
  expect(await screen.findByText(`It was made on ${inDays(-1)} and its first workout has passed, so it now starts on ${formatDay(inDays(4))}.`)).toBeInTheDocument()
  await press('Use this plan')
  await screen.findByRole('heading', { name: `${formatDay(inDays(4))}, week 1 (build)` })
})

test('when another tab used it already it says so, and nothing is planned twice', async () => {
  await saveMadePlan(madePlan(inDays(1)))
  render(<App />)
  await screen.findByRole('button', { name: 'Use this plan' })
  await startMadePlan(madePlan(inDays(1)), today)
  await press('Use this plan')
  expect(await screen.findByText("Couldn't save the plan on this phone. Try again.")).toBeInTheDocument()
  expect(await weights()).toHaveLength(4)
})
