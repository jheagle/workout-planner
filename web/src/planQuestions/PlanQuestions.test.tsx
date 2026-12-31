import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { IDBFactory } from 'fake-indexeddb'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { axe } from 'vitest-axe'
import type { UUID } from '../../../core/src/records/types'
import { localDate } from '../../../core/src/dates/localDate'
import { saveEntry } from '../data/entries/saveEntry'
import { readPlanAnswers } from '../data/plan/readPlanAnswers'
import { readPlanContext } from '../data/plan/readPlanContext'
import { savePlanAnswers } from '../data/plan/savePlanAnswers'
import { fetchSharedData } from '../data/shared/fetchSharedData'
import { userStore } from '../data/store/userStore'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'
import PlanQuestions from './PlanQuestions'

vi.mock('../data/shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const BENCH = testEntry().exercise_id
const PULL_UPS: UUID = '22222222-2222-4222-8222-222222222222'
const [BARBELL, BAR]: [UUID, UUID] = ['66666666-6666-4666-8666-666666666666', '77777777-7777-4777-8777-777777777777']

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const open = async (button = 'Start') => {
  const { container } = render(<PlanQuestions version={0} onUsed={vi.fn()} />)
  await userEvent.click(await screen.findByRole('button', { name: button }))
  return container
}
const pick = async (name: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Exercise' }))
  await userEvent.click(screen.getByRole('option', { name }))
}
const fill = async (group: string, weight: string, reps: string) => {
  const fields = within(screen.getByRole('group', { name: group }))
  for (const [label, value] of [['Weight in lbs', weight], ['Reps', reps]] as const) {
    const field = fields.getByRole('textbox', { name: label })
    await userEvent.clear(field)
    if (value) await userEvent.type(field, value)
  }
}
const saved = async () => readPlanAnswers(await userStore())
const title = (name: string) => screen.findByRole('heading', { name })

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  window.localStorage.clear()
  savePreferredUnit('lbs')
  vi.mocked(fetchSharedData).mockResolvedValue({
    ...testShared,
    equipment: [{ _id: BARBELL, key: 'barbell', name: 'Barbell' }, { _id: BAR, key: 'pull_up_bar', name: 'Pull-up bar' }],
    exerciseEquipment: [{ exercise_id: BENCH, equipment_id: BARBELL }, { exercise_id: PULL_UPS, equipment_id: BAR }]
  })
})
afterEach(cleanup)

test('someone new answers the four questions, and a plan can be built from them', async () => {
  const container = await open()
  expect(await axe(container)).toHaveNoViolations()
  expect(await title('Your goal')).toHaveFocus()
  // A goal needs a weight, so no pull-ups
  await userEvent.click(screen.getByRole('combobox', { name: 'Exercise' }))
  expect(within(screen.getByRole('listbox', { name: 'Exercises' })).getAllByRole('option').map(({ textContent }) => textContent)).toEqual(['Bench Press'])
  await userEvent.click(screen.getByRole('option', { name: 'Bench Press' }))
  await fill('What do you want to lift?', '155', '5')
  await press('Next')
  expect(screen.getByText(/^Fill in the weight you lift now/)).toBeInTheDocument()
  expect(await saved()).toEqual({})
  expect(screen.getByText(/^Never done it\?/)).toBeInTheDocument()
  await fill('What do you lift now?', '132,5', '6')
  await press('Next')

  expect(await title('Your week')).toHaveFocus()
  await press('Next')
  expect(screen.getByText('Pick at least one day.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('checkbox', { name: 'Thursday' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Monday' }))
  await userEvent.click(screen.getByRole('radio', { name: '60 minutes' }))
  expect(await axe(container)).toHaveNoViolations()
  await press('Next')

  await title('Your equipment')
  await userEvent.click(screen.getByRole('radio', { name: /^At a gym/ }))
  expect(screen.getAllByRole('checkbox', { checked: true })).toHaveLength(2)
  expect(await axe(container)).toHaveNoViolations()
  await press('Next')

  await title('Anything to avoid?')
  await pick('Pull-ups')
  expect(await axe(container)).toHaveNoViolations()
  await press('Next')

  expect(await title('Your answers')).toHaveFocus()
  expect(await axe(container)).toHaveNoViolations()
  for (const line of ['Bench Press: 155 lbs for 5 reps, in 8 weeks', 'Now: 132.5 lbs for 6 reps', 'Monday and Thursday, 60 minutes', 'Everything on the list', 'Pull-ups']) {
    expect(screen.getByText(line)).toBeInTheDocument()
  }
  expect(await saved()).toMatchObject({ liftNow: { date: localDate(), weight: { amount: 132.5, unit: 'lbs' } }, trainingDays: [1, 4], avoid: [PULL_UPS] })
  expect((await readPlanContext(new Date()))?.exercises.map(({ name }) => name)).toEqual(['Bench Press'])
})

test("what they lift now isn't asked when it was logged lately", async () => {
  await saveEntry(testEntry({ date: localDate(), reps: 5, weight: { amount: 135, unit: 'lbs' } }))
  await open()
  await pick('Bench Press')
  expect(screen.getByText(/^Last time/)).toBeInTheDocument()
  expect(screen.queryByRole('group', { name: 'What do you lift now?' })).not.toBeInTheDocument()
  await fill('What do you want to lift?', '155', '5')
  await press('Next')
  await title('Your week')
})

test('Back keeps what was filled in, and leaves what was not finished', async () => {
  await savePlanAnswers({ goal: { exerciseId: BENCH, weight: { amount: 155, unit: 'lbs' }, reps: 5, weeks: 6 }, liftNow: { exerciseId: BENCH, weight: { amount: 135, unit: 'lbs' }, reps: 5, date: localDate() } })
  await open('Go on')
  await title('Your week')
  await userEvent.click(screen.getByRole('checkbox', { name: 'Friday' }))
  await press('Back')
  await title('Your goal')
  expect(screen.getByRole('combobox', { name: 'In how long' })).toHaveValue('6')
  expect((await saved()).trainingDays).toBeUndefined()
  await userEvent.selectOptions(screen.getByRole('combobox', { name: 'In how long' }), '10')
  await press('Back')
  await userEvent.click(await screen.findByRole('button', { name: 'Go on' }))
  await title('Your week')
  expect((await saved()).goal?.weeks).toBe(10)
})

test("the goal's equipment has to be ticked, with weights that can be right", async () => {
  await savePlanAnswers({ goal: { exerciseId: BENCH, weight: { amount: 155, unit: 'lbs' }, reps: 5, weeks: 6 }, liftNow: { exerciseId: BENCH, weight: { amount: 135, unit: 'lbs' }, reps: 5, date: localDate() }, trainingDays: [1], sessionMinutes: 45 })
  await open('Go on')
  await press('Next')
  expect(screen.getByText('Pick where you train first.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('radio', { name: /^At home/ }))
  await press('Next')
  expect(screen.getByText(/^Your goal, Bench Press, needs this too: Barbell\./)).toBeInTheDocument()

  await userEvent.click(screen.getByRole('checkbox', { name: /^Barbell/ }))
  expect(screen.getByText('45 lbs, then steps of 5')).toBeInTheDocument()
  await press('Weights: Barbell')
  const step = screen.getByRole('textbox', { name: 'Each step adds' })
  await userEvent.clear(step)
  await press('Next')
  expect(screen.getByText("The weights of this one aren't right yet: Barbell.")).toBeInTheDocument()
  await userEvent.type(step, '10')
  await press('Next')
  await title('Anything to avoid?')
  expect((await saved()).equipment).toEqual({ barbell: { unit: 'lbs', min: 45, step: 10 } })
})

test('one answer can be changed at the end, without going through the others', async () => {
  await savePlanAnswers({
    goal: { exerciseId: BENCH, weight: { amount: 155, unit: 'lbs' }, reps: 5, weeks: 6 },
    liftNow: { exerciseId: BENCH, weight: { amount: 135, unit: 'lbs' }, reps: 5, date: localDate() },
    trainingDays: [1],
    sessionMinutes: 45,
    equipment: { barbell: { unit: 'lbs', min: 45, step: 5 } },
    avoid: []
  })
  render(<PlanQuestions version={0} onUsed={vi.fn()} />)
  expect(await screen.findByText('Nothing to avoid')).toBeInTheDocument()
  await press('Change: Anything to avoid?')
  await userEvent.type(screen.getByRole('textbox', { name: 'Your weight in lbs, if you like' }), '180')
  await press('Next')
  await title('Your answers')
  expect(screen.getByText('Your weight: 180 lbs')).toBeInTheDocument()
})
