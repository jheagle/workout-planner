import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { addDays } from '../../../core/src/dates/addDays'
import { localDate } from '../../../core/src/dates/localDate'
import { weekdayOf } from '../../../core/src/dates/weekdayOf'
import type { SetWeight } from '../../../core/src/gym/types'
import { examplePlan } from '../../../core/src/madePlan/examplePlan'
import { saveEntry } from '../data/entries/saveEntry'
import { askPlanner } from '../data/plan/askPlanner'
import { Paused } from '../data/plan/Paused'
import { PlannerProblem } from '../data/plan/PlannerProblem'
import { readWaitingPlan } from '../data/plan/waitingPlan'
import { readPlanAnswers } from '../data/plan/readPlanAnswers'
import { savePlanAnswers } from '../data/plan/savePlanAnswers'
import { ServerRefusal } from '../data/sync/askServer'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { userStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { formatDay } from '../plan/format/formatDay'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'
import PlanQuestions from './PlanQuestions'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))
vi.mock('../data/plan/askPlanner', () => ({ askPlanner: vi.fn() }))

const BENCH = testEntry().exercise_id
const today = localDate()
const inDays = (days: number) => addDays(today, days)
const lbs = (amount: number): SetWeight => ({ amount, unit: 'lbs' })
const goalOf = (amount: number) => ({ exerciseId: BENCH, weight: lbs(amount), reps: 5, weeks: 4 })
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const title = (name: string | RegExp) => screen.findByRole('heading', { name })
const open = async () => {
  const { container } = render(<PlanQuestions version={0} onUsed={vi.fn()} />)
  await screen.findByRole('button', { name: 'Make my plan' })
  return container
}

beforeEach(async () => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.clear()
  savePreferredUnit('lbs')
  vi.mocked(fetchSharedData).mockResolvedValue({ ...testShared, equipment: testShared.equipment.map(one => ({ ...one, key: 'barbell' })) })
  vi.mocked(askPlanner).mockReset().mockImplementation(context => Promise.resolve({ plan: examplePlan(context, 'Made up'), isExample: true }))
  await saveEntry(testEntry({ date: today, reps: 5, weight: lbs(165) }))
  // The day after tomorrow is the only day they train
  await savePlanAnswers({ goal: goalOf(175), trainingDays: [weekdayOf(inDays(2))], sessionMinutes: 60, equipment: { barbell: { unit: 'lbs', min: 45, step: 5 } }, avoid: [] })
})
afterEach(cleanup)

test('a plan can be made, and is still there after the app was closed', async () => {
  const container = await open()
  expect(screen.getByLabelText('First day')).toHaveValue(inDays(2))
  expect(screen.getByRole('link', { name: "What's sent" })).toHaveAttribute('href', '#privacy')
  expect(await axe(container)).toHaveNoViolations()
  await press('Make my plan')
  expect(await title('Your plan: Bench Press, 175 lbs in 4 weeks')).toHaveFocus()
  expect(screen.getByText("Example, don't train with this")).toBeInTheDocument()
  expect(screen.getByText(`It starts on ${formatDay(inDays(2))}.`)).toBeInTheDocument()
  expect(await axe(container)).toHaveNoViolations()

  cleanup()
  render(<PlanQuestions version={0} onUsed={vi.fn()} />)
  expect(await title(/^Your plan/)).not.toHaveFocus()
  // The same answers: the same plan, without asking again
  await press('Not this one')
  expect(await title('Your answers')).toHaveFocus()
  await press('Make my plan')
  await title(/^Your plan/)
  expect(askPlanner).toHaveBeenCalledTimes(1)
})

test('it can be stopped while they wait', async () => {
  let signal: AbortSignal | undefined
  vi.mocked(askPlanner).mockImplementationOnce((_context, given) => {
    signal = given
    return new Promise(() => undefined)
  })
  const container = await open()
  await press('Make my plan')
  expect(await title('Making your plan')).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  await vi.waitFor(() => { expect(signal).toBeDefined() })
  await press('Stop')
  expect(await title('Your answers')).toHaveFocus()
  expect(signal?.aborted).toBe(true)
})

test('leaving the page does not stop it, and it goes on once they are back', async () => {
  vi.mocked(askPlanner).mockImplementationOnce((_context, _signal, waiting) => {
    waiting?.onStarted?.('a')
    return new Promise(() => undefined)
  })
  await open()
  await press('Make my plan')
  await vi.waitFor(() => { expect(readWaitingPlan()).toBeDefined() })
  cleanup()
  expect(vi.mocked(askPlanner).mock.calls[0]?.[1].reason).toBeInstanceOf(Paused)

  render(<PlanQuestions version={0} onUsed={vi.fn()} />)
  await title('Your plan: Bench Press, 175 lbs in 4 weeks')
  expect(vi.mocked(askPlanner).mock.calls[1]?.[2]?.id).toBe('a')
})

test('when no plan came out it says so, and they can try again', async () => {
  vi.mocked(askPlanner).mockRejectedValueOnce(new Error('No plan'))
  await open()
  await press('Make my plan')
  expect(await screen.findByText(/^Couldn't make your plan/)).toBeInTheDocument()
  await press('Make my plan')
  await title(/^Your plan/)
})

test.each([
  [new PlannerProblem('signIn'), /^Sign in first/],
  [new PlannerProblem('offline'), /^Couldn't reach the server/],
  [new PlannerProblem('offline', undefined, { cause: new ServerRefusal(500, 'Something went wrong', { reference: '7F3-K2Q' }) }), /^Something went wrong on our server.*7F3-K2Q/],
  [new PlannerProblem('busy'), /^A plan is being made already/],
  [new PlannerProblem('later', new Date(2027, 0, 11, 9)), /^You've had your plans for now.* from Monday 2027-01-11\.$/],
  [new PlannerProblem('checks'), /^None of the plans were safe enough/]
])('it says what they can do about it: %s', async (problem, text) => {
  vi.mocked(askPlanner).mockRejectedValueOnce(problem)
  await open()
  await press('Make my plan')
  expect(await screen.findByText(text)).toBeInTheDocument()
})

test('they can pick another day to start, not in the past or far away', async () => {
  await open()
  const field = screen.getByLabelText('First day')
  for (const wrong of [inDays(-1), inDays(29), '']) {
    fireEvent.change(field, { target: { value: wrong } })
    await press('Make my plan')
    expect(screen.getByText(`Pick a first day from ${today} to ${inDays(28)}.`)).toBeInTheDocument()
  }
  expect(askPlanner).not.toHaveBeenCalled()
  fireEvent.change(field, { target: { value: inDays(3) } })
  expect(screen.getByText(`Your first workout is on ${formatDay(inDays(9))}.`)).toBeInTheDocument()
  await press('Make my plan')
  expect(await screen.findByText(`It starts on ${formatDay(inDays(3))}.`)).toBeInTheDocument()
})

test.each([
  ['Use 175 lbs', goalOf(175), 'Your plan: Bench Press, 175 lbs in 4 weeks'],
  ['Take 8 weeks', { ...goalOf(190), weeks: 8 }, 'Your plan: Bench Press, 190 lbs in 8 weeks']
])("a goal that's out of reach: %s changes it and makes the plan", async (button, goal, plan) => {
  await savePlanAnswers({ goal: goalOf(190) })
  const container = await open()
  await press('Make my plan')
  expect(await title('190 lbs for 5 reps is a lot for 4 weeks')).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  expect(askPlanner).not.toHaveBeenCalled()
  await press(button)
  await title(plan)
  expect(screen.queryByText(/^It's a step on the way/)).not.toBeInTheDocument()
  expect(readPlanAnswers(await userStore()).goal).toEqual(goal)
})

test('they can go on with their own goal, and the plan says what it works up to', async () => {
  await savePlanAnswers({ goal: goalOf(190) })
  await open()
  await press('Make my plan')
  await title(/is a lot for/)
  await press('Go on with 190 lbs')
  await title('Your plan: Bench Press, 175 lbs in 4 weeks')
  expect(screen.getByText("It's a step on the way to your goal of 190 lbs.")).toBeInTheDocument()
  expect(readPlanAnswers(await userStore()).goal).toEqual(goalOf(190))
})

test('changing an answer takes the warning away', async () => {
  await savePlanAnswers({ goal: goalOf(190) })
  await open()
  await press('Make my plan')
  await title(/is a lot for/)
  await press('Change: Your week')
  await press('Next')
  await title('Your answers')
  expect(screen.getByRole('button', { name: 'Make my plan' })).toBeInTheDocument()
})
