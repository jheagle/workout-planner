import { expect, test } from 'vitest'
import type { PlanAnswers } from '../planAnswers/types.ts'
import { validPlan } from '../planner/fixture.ts'
import type { BodyWeight, UUID, Workout } from '../records/types.ts'
import { isMadePlan } from './isMadePlan.ts'
import { planFingerprint } from './planFingerprint.ts'
import type { MadePlan } from './types.ts'

const id = (digit: string): UUID => `${digit.repeat(8)}-1111-4111-8111-111111111111` as UUID

const madePlan = (): MadePlan => ({
  plan: validPlan(),
  goal: { exerciseId: id('a'), weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 4 },
  schedule: [
    { week: 1, startDate: '2026-12-03', kind: 'build' }, { week: 2, startDate: '2026-12-10', kind: 'build' },
    { week: 3, startDate: '2026-12-17', kind: 'taper' }, { week: 4, startDate: '2026-12-24', kind: 'test' }
  ],
  made: '2026-12-02',
  madeFrom: 'abc'
})

test('a made plan is one, also after a trip through JSON, and an example', () => {
  expect(isMadePlan(JSON.parse(JSON.stringify(madePlan())))).toBe(true)
  expect(isMadePlan({ ...madePlan(), isExample: true })).toBe(true)
})

test.each([
  ['nothing', null],
  ['no weeks', { ...madePlan(), plan: { summary: '', weeks: [] }, schedule: [] }],
  ['a week without its dates', { ...madePlan(), schedule: madePlan().schedule.slice(1) }],
  ['a day that does not exist', { ...madePlan(), made: '2026-02-30' }],
  ['a week that starts on no day', { ...madePlan(), schedule: madePlan().schedule.map(week => ({ ...week, startDate: 'soon' })) }],
  ['a kind of week the app does not know', { ...madePlan(), schedule: madePlan().schedule.map(week => ({ ...week, kind: 'party' })) }],
  ['no goal', { ...madePlan(), goal: undefined }],
  ['a weekday that does not exist', { ...madePlan(), plan: { summary: '', weeks: validPlan().weeks.map(week => ({ ...week, days: [{ dayOfWeek: 9, exercises: [] }] })) } }],
  ['nothing it was made from', { ...madePlan(), madeFrom: undefined }]
])('%s is not a made plan', (_what, value) => {
  expect(isMadePlan(value)).toBe(false)
})

test('the fingerprint changes with the answers, the log or a picked day, and not with their order', async () => {
  const answers: PlanAnswers = { trainingDays: [1, 4], sessionMinutes: 60 }
  const workouts: Workout[] = [{ _id: id('1'), exercise_id: id('a'), reps: 5 }, { _id: id('2'), exercise_id: id('a'), reps: 6 }]
  const bodyWeights: BodyWeight[] = [{ _id: id('3'), date: '2026-12-01', weight: '80', unit: 'kg' }]
  const base = { answers, unit: 'lbs' as const, workouts, bodyWeights }
  const first = await planFingerprint(base)
  expect(first).toMatch(/^[0-9a-f]{64}$/)
  expect(await planFingerprint({ ...base, answers: { sessionMinutes: 60, avoid: undefined, trainingDays: [1, 4] }, workouts: workouts.toReversed() })).toBe(first)

  const others = await Promise.all([
    planFingerprint({ ...base, answers: { ...answers, sessionMinutes: 45 } }),
    planFingerprint({ ...base, unit: 'kg' }),
    planFingerprint({ ...base, startDate: '2027-01-04' }),
    planFingerprint({ ...base, workouts: [{ _id: id('1'), exercise_id: id('a'), reps: 8 }, ...workouts.slice(1)] }),
    planFingerprint({ ...base, bodyWeights: [] })
  ])
  expect(new Set([first, ...others]).size).toBe(6)
})
