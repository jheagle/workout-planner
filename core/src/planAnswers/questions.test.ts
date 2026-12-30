import { describe, expect, test } from 'vitest'
import type { UUID, Workout } from '../records/types.ts'
import { readNumber } from '../utilities/readNumber.ts'
import { canBeGoal } from './canBeGoal.ts'
import { hasRecentLift } from './hasRecentLift.ts'
import { openQuestion } from './openQuestion.ts'
import type { PlanAnswers } from './types.ts'

const BENCH: UUID = '11111111-1111-4111-8111-111111111111'
const TODAY = '2026-12-30'
const set = (values: Partial<Workout>): Workout => ({ _id: BENCH, exercise_id: BENCH, date: '2026-12-01', reps: 5, weight: '100', unit: 'kg', ...values })

test('a lift is known from a set with a weight in the last 90 days', () => {
  expect(hasRecentLift(BENCH, [set({})], TODAY)).toBe(true)
  expect(hasRecentLift(BENCH, [set({ date: '2026-10-01' })], TODAY)).toBe(true)
  expect(hasRecentLift(BENCH, [set({ date: '2026-09-30' }), set({ date: '2026-12-31' })], TODAY)).toBe(false)
  expect(hasRecentLift(BENCH, [{ _id: BENCH, exercise_id: BENCH, date: '2026-12-01', reps: 5 }, set({ reps: 0 }), set({ exercise_id: '22222222-2222-4222-8222-222222222222' })], TODAY)).toBe(false)
})

test('a goal is a lift that adds weight', () => {
  expect(canBeGoal(['barbell', 'bench'])).toBe(true)
  expect(canBeGoal(['pull_up_bar'])).toBe(false)
  expect(canBeGoal(['assisted_machine'])).toBe(false)
  expect(canBeGoal([])).toBe(false)
})

describe('openQuestion', () => {
  const weight = { amount: 100, unit: 'kg' } as const
  const answers: PlanAnswers = {
    goal: { exerciseId: BENCH, weight, reps: 5, weeks: 8 },
    liftNow: { exerciseId: BENCH, weight, reps: 5, date: '2026-12-30' },
    trainingDays: [1],
    sessionMinutes: 60,
    equipment: { barbell: { unit: 'kg', min: 20, step: 2.5 } },
    avoid: []
  }
  const ask = (changed: PlanAnswers, isLogged = false) => openQuestion({ ...answers, ...changed }, { isLogged, needs: ['barbell'] }, TODAY)

  test('is none once all are answered', () => {
    expect(ask({})).toBeNull()
    expect(ask({ liftNow: undefined }, true)).toBeNull()
  })

  test.each<[string, PlanAnswers]>([
    ['goal', { goal: undefined }],
    ['goal', { liftNow: undefined }],
    ['goal', { liftNow: { exerciseId: BENCH, weight, reps: 5, date: '2026-09-30' } }],
    ['goal', { liftNow: { exerciseId: '22222222-2222-4222-8222-222222222222', weight, reps: 5, date: TODAY } }],
    ['week', { trainingDays: undefined, equipment: undefined }],
    ['week', { sessionMinutes: undefined }],
    ['equipment', { equipment: undefined }],
    ['equipment', { equipment: { bench: {} } }],
    ['avoid', { avoid: undefined }],
    ['avoid', { avoid: [BENCH] }]
  ])('is the %s with %o', (question, changed) => { expect(ask(changed)).toBe(question) })
})

test.each([['82.5', 82.5], [' 82,5 ', 82.5], ['0', 0], ['', null], ['-5', null], ['1e9', null], ['1,000.5', null], ['ten', null]])('reads "%s"', (text, number) => {
  expect(readNumber(text)).toBe(number)
})
