import { describe, expect, test } from 'vitest'
import type { GymProfile } from '../gym/types.ts'
import type { BodyWeight } from '../records/types.ts'
import { buildPlanContext } from './buildPlanContext.ts'
import { equipmentId, fixtureGoal, fixtureId, fixtureProfile, fixtureRows, fixtureToday, fixtureWorkout } from './fixture.ts'
import type { ContextExercise, PlanContext, PlanRows } from './types.ts'

const build = (overrides: Partial<Parameters<typeof buildPlanContext>[0]> = {}): PlanContext =>
  buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday(), ...overrides })

const find = ({ exercises }: PlanContext, name: string): ContextExercise | undefined => exercises.find(({ id }) => id === fixtureId(name))

const weighIn = (date: BodyWeight['date'], weight: BodyWeight['weight'], unit: BodyWeight['unit']): BodyWeight => ({ _id: crypto.randomUUID(), date, weight, unit })

describe('exercises', () => {
  test('only those the gym has all the equipment for, by name, without the no-gos', () => {
    expect(build().exercises.map(({ id }) => id)).toEqual(['bench', 'squat', 'pullup'])
    expect(build({ profile: { ...fixtureProfile(), avoid: [fixtureId('squat')] } }).exercises.map(({ id }) => id)).toEqual(['bench', 'pullup'])
  })

  test('the loaded equipment is named by its key; none for bodyweight', () => {
    expect(find(build(), 'bench')).toMatchObject({ equipment: ['barbell', 'bench'], loadedEquipment: 'barbell' })
    expect(find(build(), 'pullup')).toMatchObject({ equipment: ['pull_up_bar'], loadedEquipment: null, load: null })
  })

  test("the load is its own machine's when the profile has one, else its equipment's", () => {
    const machines: GymProfile['machines'] = { [fixtureId('bench')]: { equipment: 'barbell', name: 'bench station', unit: 'lbs', min: 45, step: 10 } }
    const context = build({ profile: { ...fixtureProfile(), machines } })
    expect(find(context, 'bench')).toMatchObject({ loadedEquipment: 'barbell', load: { name: 'bench station', step: 10 } })
    expect(find(context, 'squat')?.load).toEqual({ unit: 'lbs', min: 45, step: 5 })
  })

  test("muscles by share, regions under their muscle's name", () => {
    expect(find(build(), 'bench')?.muscles).toEqual([
      { muscleId: 'chest_mid_lower', groupId: 'chest', name: 'Pectorals: Mid and lower chest', share: 100 },
      { muscleId: 'triceps', groupId: 'triceps', name: 'Triceps', share: 50 }
    ])
  })

  test('the last session and the estimated max ignore workouts after today', () => {
    const bench = find(build(), 'bench')
    expect(bench?.last).toEqual({ date: '2026-11-23', sets: 3, reps: 5, weight: { amount: 165, unit: 'lbs' } })
    // 165 x (1 + 5/30) = 192.5
    expect(bench?.estimatedMax).toEqual({ amount: 192.5, unit: 'lbs' })
  })

  test("estimated maxes are in the profile's unit, from the last 90 days", () => {
    // 100 kg = 220.46 lbs, x (1 + 8/30)
    expect(find(build(), 'squat')?.estimatedMax).toEqual({ amount: 279.3, unit: 'lbs' })
    expect(find(build(), 'pullup')?.estimatedMax).toBeNull()
    // 90 days after the squat, and 91
    expect(find(build({ today: new Date(2027, 1, 21, 0, 30) }), 'squat')?.estimatedMax).not.toBeNull()
    expect(find(build({ today: new Date(2027, 1, 22, 0, 30) }), 'squat')?.estimatedMax).toBeNull()
  })
})

test('the goal has its exercise, the max now and the max it needs', () => {
  expect(build().goal).toMatchObject({
    exerciseId: 'bench', name: 'Barbell bench press', estimatedMax: { amount: 192.5, unit: 'lbs' }, targetMax: { amount: 204.2, unit: 'lbs' }
  })
})

test('muscle priority is by key, a muscle with regions by its regions', () => {
  const { musclePriority } = build()
  expect(musclePriority.map(({ muscleId }) => muscleId).sort()).toEqual(['chest_mid_lower', 'lats', 'quads', 'triceps'])
  expect(musclePriority.map(({ name }) => name)).toContain('Pectorals: Mid and lower chest')
})

test('the bodyweight is the latest up to today', () => {
  const bodyWeights = [weighIn('2026-12-01', '170', 'lbs'), weighIn('2026-11-23', '74.3', 'kg')]
  expect(build({ rows: { ...fixtureRows(), bodyWeights }, today: new Date(2026, 10, 30) }).bodyweight)
    .toEqual({ amount: 163.8, unit: 'lbs', date: '2026-11-23' })
})

describe('an assisted exercise', () => {
  const rows = (): PlanRows => {
    const base = fixtureRows()
    return {
      ...base,
      exercises: [...base.exercises, { _id: fixtureId('assisted'), name: 'Assisted pull-up' }],
      exerciseEquipment: [...base.exerciseEquipment, { exercise_id: fixtureId('assisted'), equipment_id: equipmentId('assisted_machine') }],
      workouts: [...base.workouts, fixtureWorkout('assisted', { date: '2026-11-20', sets: 2, reps: 8, weight: '40', unit: 'lbs' })],
      bodyWeights: [weighIn('2026-11-01', '180', 'lbs')]
    }
  }
  const profile: GymProfile = {
    ...fixtureProfile(),
    equipment: { ...fixtureProfile().equipment, assisted_machine: { unit: 'lbs', min: 10, step: 10, max: 180, assisted: true } },
    repMaxes: { [fixtureId('pullup')]: 5 }
  }

  test('has no estimated max, and starts from the rep max of the exercise it helps with', () => {
    const assistedVersions = { [fixtureId('assisted')]: fixtureId('pullup') }
    expect(find(build({ profile: { ...profile, assistedVersions }, rows: rows() }), 'assisted'))
      .toMatchObject({ estimatedMax: null, startingPoint: { reps: 8, weight: { amount: 20, unit: 'lbs' } } })
    expect(find(build({ profile, rows: rows() }), 'assisted')).not.toHaveProperty('startingPoint')
  })
})

describe('added weight (a dip belt)', () => {
  const profile = (): GymProfile => ({
    ...fixtureProfile(),
    equipment: { ...fixtureProfile().equipment, dip_bars: {} },
    addedWeight: { [fixtureId('dips')]: { equipment: 'dip_belt', name: 'dip belt', unit: 'lbs', min: 5, step: 5 } }
  })
  const rows = (bodyWeights = [weighIn('2026-11-01', '180', 'lbs')]): PlanRows => {
    const base = fixtureRows()
    return {
      ...base,
      exercises: [...base.exercises, { _id: fixtureId('dips'), name: 'Dips' }],
      exerciseEquipment: [...base.exerciseEquipment, { exercise_id: fixtureId('dips'), equipment_id: equipmentId('dip_bars') }],
      workouts: [...base.workouts,
        fixtureWorkout('dips', { date: '2026-11-20', sets: 2, reps: 10, weight: '45', unit: 'lbs' }),
        fixtureWorkout('dips', { date: '2026-11-23', sets: 1, reps: 15 })],
      bodyWeights
    }
  }

  test('the exercise stays bodyweight, with the belt as its added load', () => {
    expect(find(build({ profile: profile(), rows: rows() }), 'dips')).toMatchObject({
      loadedEquipment: null, load: null, addedEquipment: 'dip_belt', addedLoad: { name: 'dip belt', unit: 'lbs', min: 5, step: 5 }
    })
  })

  test('its estimated max is of bodyweight plus the belt, sets without the belt too', () => {
    // (180 + 45) x (1 + 10/30) = 300 beats 180 x (1 + 15/30) = 270
    expect(find(build({ profile: profile(), rows: rows() }), 'dips')?.estimatedMax).toEqual({ amount: 300, unit: 'lbs' })
    expect(find(build({ profile: profile(), rows: rows([]) }), 'dips')?.estimatedMax).toBeNull()
  })

  test("a bodyweight exercise with a rep max counts bodyweight too; others don't", () => {
    // Pull-ups: 3 x 8 at 180 lbs
    const withRepMax = { ...profile(), repMaxes: { [fixtureId('pullup')]: 10 } }
    expect(find(build({ profile: withRepMax, rows: rows() }), 'pullup')?.estimatedMax).toEqual({ amount: 228, unit: 'lbs' })
    expect(find(build({ profile: profile(), rows: rows() }), 'pullup')?.estimatedMax).toBeNull()
  })

  test('a goal on the belt needs bodyweight plus the belt', () => {
    const goal = { ...fixtureGoal(), exerciseId: fixtureId('dips'), weight: { amount: 50, unit: 'lbs' as const }, reps: 10 }
    // (180 + 50) x (1 + 10/30)
    expect(build({ goal, profile: profile(), rows: rows() }).goal.targetMax).toEqual({ amount: 306.7, unit: 'lbs' })
  })
})
