import { describe, expect, test } from 'vitest'
import { isLoaded } from '../gym/isLoaded.ts'
import { buildPlanContext } from '../planner/buildPlanContext.ts'
import { checkGoal } from '../planner/checks/checkGoal.ts'
import { fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureToday } from '../planner/fixture.ts'
import type { UUID } from '../records/types.ts'
import { isPlanAnswers } from './isPlanAnswers.ts'
import { planInput } from './planInput.ts'
import type { PlanAnswers } from './types.ts'
import { usualEquipment } from './usualEquipment.ts'

const BENCH: UUID = '11111111-1111-4111-8111-111111111111'

const answers = (): PlanAnswers => ({
  goal: { exerciseId: BENCH, weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 8 },
  liftNow: { exerciseId: BENCH, weight: { amount: 135, unit: 'lbs' }, reps: 8, date: '2026-11-26' },
  trainingDays: [1, 3, 5],
  sessionMinutes: 60,
  equipment: { barbell: { unit: 'lbs', min: 45, step: 5 }, bench: {} },
  avoid: [BENCH],
  bodyweight: { amount: 80, unit: 'kg' }
})

describe('isPlanAnswers', () => {
  test('takes every answer, some of them, or none yet', () => {
    expect(isPlanAnswers(answers())).toBe(true)
    expect(isPlanAnswers({ trainingDays: [7], goal: undefined })).toBe(true)
    expect(isPlanAnswers({ equipment: {} })).toBe(true)
    expect(isPlanAnswers({})).toBe(true)
  })

  test.each<[string, unknown]>([
    ['no record', undefined],
    ['a list', []],
    ['a goal for weeks without end', { goal: { ...answers().goal, weeks: 1e9 } }],
    ['a goal of half a rep', { goal: { ...answers().goal, reps: 0.5 } }],
    ['a goal without a weight', { goal: { ...answers().goal, weight: null } }],
    ['a goal on no exercise', { goal: { ...answers().goal, exerciseId: 'bench' } }],
    ['a lift on a day that does not exist', { liftNow: { ...answers().liftNow, date: '2026-02-30' } }],
    ['a lift of nothing', { liftNow: { ...answers().liftNow, weight: { amount: 0, unit: 'kg' } } }],
    ['no days', { trainingDays: [] }],
    ['a day twice', { trainingDays: [1, 1] }],
    ['an eighth day', { trainingDays: [8] }],
    ['a session of a whole day', { sessionMinutes: 1440 }],
    ['equipment that never gets heavier', { equipment: { barbell: { unit: 'lbs', min: 45, step: 0 } } }],
    ['equipment with a field missing', { equipment: { barbell: { unit: 'lbs', min: 45 } } }],
    ['equipment with its heaviest under its lightest', { equipment: { dumbbells: { unit: 'lbs', min: 45, step: 5, max: 10 } } }],
    ['equipment that is only ticked', { equipment: { bench: true } }],
    ['a no-go by name', { avoid: ['Squat'] }],
    ['a bodyweight in stone', { bodyweight: { amount: 12, unit: 'stone' } }]
  ])('refuses %s', (_, wrong) => {
    expect(isPlanAnswers(wrong)).toBe(false)
  })
})

describe('planInput', () => {
  test('is a goal, a profile in the unit they see, and what they said they lift', () => {
    const { goal, equipment } = answers()
    expect(planInput(answers(), 'lbs')).toEqual({
      goal,
      profile: { unit: 'lbs', daysPerWeek: 3, trainingDays: [1, 3, 5], sessionMinutes: 60, equipment, avoid: [BENCH], bodyweight: { amount: 176.4, unit: 'lbs' } },
      stated: [expect.objectContaining({ exercise_id: BENCH, date: '2026-11-26', reps: 8, weight: 135, unit: 'lbs' })]
    })
  })

  test.each(['goal', 'trainingDays', 'sessionMinutes', 'equipment'] as const)('is nothing without the %s', field => {
    expect(planInput({ ...answers(), [field]: undefined }, 'lbs')).toBeNull()
  })

  test('does without the rest', () => {
    const input = planInput({ ...answers(), liftNow: undefined, avoid: undefined, bodyweight: undefined }, 'kg')
    expect(input?.stated).toEqual([])
    expect(input?.profile).not.toHaveProperty('bodyweight')
  })
})

describe('a lift they said they can do', () => {
  const rows = { ...fixtureRows(), workouts: [] }
  const build = (weight?: number) => buildPlanContext({
    goal: fixtureGoal(),
    profile: fixtureProfile(),
    rows,
    stated: weight ? planInput({ ...answers(), liftNow: { exerciseId: fixtureId('bench'), weight: { amount: weight, unit: 'lbs' }, reps: 5, date: '2026-11-26' } }, 'lbs')?.stated ?? [] : [],
    today: fixtureToday()
  })

  test('is what the goal and the first week are measured from', () => {
    const { goal, exercises } = build(165)
    expect(goal.estimatedMax).toEqual({ amount: 192.5, unit: 'lbs' })
    expect(exercises.find(({ id }) => id === fixtureId('bench'))?.last).toMatchObject({ reps: 5, weight: { amount: 165, unit: 'lbs' } })
    expect(checkGoal(fixtureGoal(), build(165))).toEqual([])
    expect(checkGoal(fixtureGoal(), build(95))).toMatchObject([{ path: 'goal' }])
  })

  test("didn't train a muscle", () => {
    expect(build(165).musclePriority).toEqual(build().musclePriority)
  })
})

test('the usual equipment is sound, in the unit they see, and a bench has no weights', () => {
  const keys = ['barbell', 'ez_bar', 'smith_machine', 't_bar_row', 'dumbbells', 'kettlebell', 'machine', 'cable_machine', 'assisted_machine']
  for (const unit of ['kg', 'lbs'] as const) {
    const equipment = Object.fromEntries(keys.map(key => [key, usualEquipment(key, unit)]))
    expect(isPlanAnswers({ equipment })).toBe(true)
    expect(Object.values(equipment).every(one => isLoaded(one) && one.unit === unit)).toBe(true)
  }
  expect(usualEquipment('bench', 'kg')).toEqual({})
})
