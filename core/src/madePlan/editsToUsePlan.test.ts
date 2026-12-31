import { expect, test } from 'vitest'
import { plannedDays } from '../plan/plannedDays.ts'
import type { Exercise, Plan, PlannedWorkout, UUID } from '../records/types.ts'
import { madePlanDays } from './madePlanDays.ts'
import { planFromToday } from './planFromToday.ts'
import type { MadePlan } from './types.ts'
import { MADE_PLAN_ID } from './types.ts'
import { editsToUsePlan } from './editsToUsePlan.ts'

const id = (digit: string): UUID => `${digit.repeat(8)}-1111-4111-8111-111111111111` as UUID
const exercises: Exercise[] = [{ _id: id('a'), name: 'Bench Press' }, { _id: id('b'), name: 'Pull-ups' }]
const names = new Map(exercises.map(({ _id, name }) => [_id, name]))
const bench = { exerciseId: id('a'), equipmentId: 'barbell', sets: 3, reps: 5, weight: { amount: 137.5, unit: 'lbs' } } as const
const pullUps = { exerciseId: id('b'), equipmentId: null, sets: 2, reps: 8, weight: null } as const

/** Two weeks from Thursday 2026-12-31, on Thursdays and Mondays. */
const madePlan = (): MadePlan => ({
  plan: {
    summary: 'A little more each week.',
    weeks: [1, 2].map(week => ({ week, days: [{ dayOfWeek: 1, exercises: [{ ...pullUps }] }, { dayOfWeek: 4, exercises: [{ ...bench }, { ...pullUps }] }] }))
  },
  goal: { exerciseId: id('a'), weight: { amount: 140, unit: 'lbs' }, reps: 5, weeks: 2 },
  schedule: [{ week: 1, startDate: '2026-12-31', kind: 'build' }, { week: 2, startDate: '2027-01-07', kind: 'test' }],
  made: '2026-12-30',
  madeFrom: 'abc'
})
const datesOf = (made: MadePlan) => madePlanDays(made, names).map(({ date }) => date)

test('each workout has its date, also in a week that starts on a Thursday', () => {
  expect(datesOf(madePlan())).toEqual(['2026-12-31', '2027-01-04', '2027-01-07', '2027-01-11'])
  expect(madePlanDays(madePlan(), names)[2]).toEqual({
    date: '2027-01-07', week: 2, kind: 'test', exercises: [
      { exercise_id: id('a'), name: 'Bench Press', sets: 3, reps: 5, weight: '137.5', unit: 'lbs' },
      { exercise_id: id('b'), name: 'Pull-ups', sets: 2, reps: 8 }
    ]
  })
})

test.each([
  ['2026-12-31', '2026-12-31'],
  ['2027-01-01', '2027-01-07'],
  ['2027-01-07', '2027-01-07'],
  ['2027-01-08', '2027-01-14']
] as const)('used on %s, it starts on %s', (today, first) => {
  expect(datesOf(planFromToday(madePlan(), today))[0]).toBe(first)
})

test('using it gives the days that were shown, in place of the plan before it', () => {
  const old = { _id: id('1'), created: '2027-01-02', status: 'active', summary: 'The one before' } as Plan
  const older: Plan = { _id: id('2'), created: '2026-11-01', status: 'replaced' }
  const edits = editsToUsePlan(madePlan(), [old, older], '2027-01-02')
  const put = (table: string) => edits.flatMap(edit => edit.table === table && 'put' in edit ? [edit.put] : [])
  const plans = put('plans') as Plan[]
  expect(plans).toMatchObject([{ ...old, status: 'replaced' }, { created: '2027-01-02', status: 'active', start_date: '2027-01-07', goal_weight: '140' }])
  expect(edits).toContainEqual({ table: 'made_plans', remove: MADE_PLAN_ID })
  expect(plannedDays(plans, put('planned_workouts') as PlannedWorkout[], exercises, '2027-01-02'))
    .toEqual(madePlanDays(planFromToday(madePlan(), '2027-01-02'), names))
})

test('an example stays an example', () => {
  expect(editsToUsePlan({ ...madePlan(), isExample: true }, [], '2026-12-31')[0]).toMatchObject({ put: { is_example: true } })
  expect(madePlanDays({ ...madePlan(), isExample: true }, names)[0]).toMatchObject({ isExample: true })
})

test('one without workouts, or with an exercise that is none, is not used', () => {
  const { plan } = madePlan()
  const withWeeks = (days: MadePlan['plan']['weeks'][number]['days']): MadePlan => ({ ...madePlan(), plan: { ...plan, weeks: plan.weeks.map(week => ({ ...week, days })) } })
  expect(() => editsToUsePlan(withWeeks([]), [], '2026-12-31')).toThrow('no workouts')
  expect(() => editsToUsePlan(withWeeks([{ dayOfWeek: 1, exercises: [{ ...bench, exerciseId: 'bench' }] }]), [], '2026-12-31')).toThrow('Not an exercise')
})
