import type { EquipmentKey, GymProfile } from '../gym/types.ts'
import type { UUID, Workout } from '../records/types.ts'
import type { Goal, PlanRows } from './types.ts'

/*
 * A small gym and history for the planner's tests, here and in the old code. Its ids are words instead of UUIDs, so a test
 * reads well, and a muscle's and a piece of equipment's differ from their keys, so a test can tell which one code uses.
 */

export const fixtureId = (name: string): UUID => name as UUID

export const muscleId = (key: string): UUID => fixtureId(`muscle-${key}`)

export const equipmentId = (key: EquipmentKey): UUID => fixtureId(`equipment-${key}`)

/** A workout. Its own id doesn't matter to a plan. */
export const fixtureWorkout = (exercise: string, workout: Partial<Workout>): Workout =>
  ({ _id: crypto.randomUUID(), exercise_id: fixtureId(exercise), ...workout })

const EQUIPMENT: EquipmentKey[] = ['barbell', 'bench', 'pull_up_bar', 'treadmill', 'dip_bars', 'assisted_machine', 'machine', 'dip_belt']

const link = (exercise: string, muscle: string, rank: number) => ({ exercise_id: fixtureId(exercise), muscle_id: muscleId(muscle), muscle_rank: rank })

const needs = (exercise: string, equipment: EquipmentKey) => ({ exercise_id: fixtureId(exercise), equipment_id: equipmentId(equipment) })

export const fixtureRows = (): PlanRows => ({
  muscles: [
    { _id: muscleId('chest'), key: 'chest', name: 'Pectorals' },
    { _id: muscleId('chest_mid_lower'), key: 'chest_mid_lower', name: 'Mid and lower chest', parent_id: muscleId('chest') },
    { _id: muscleId('quads'), key: 'quads', name: 'Quadriceps' },
    { _id: muscleId('lats'), key: 'lats', name: 'Latissimus Dorsi' },
    { _id: muscleId('triceps'), key: 'triceps', name: 'Triceps' }
  ],
  equipment: EQUIPMENT.map(key => ({ _id: equipmentId(key), key, name: key.replace(/_/g, ' ') })),
  exercises: [
    { _id: fixtureId('bench'), name: 'Barbell bench press' },
    { _id: fixtureId('squat'), name: 'Barbell squat' },
    { _id: fixtureId('pullup'), name: 'Pull-up' },
    { _id: fixtureId('treadmill-sprint'), name: 'Treadmill sprint' }
  ],
  exerciseMuscle: [
    link('bench', 'chest_mid_lower', 100),
    link('bench', 'triceps', 50),
    link('squat', 'quads', 100),
    link('pullup', 'lats', 100)
  ],
  exerciseEquipment: [
    needs('bench', 'barbell'),
    needs('bench', 'bench'),
    needs('squat', 'barbell'),
    needs('pullup', 'pull_up_bar'),
    needs('treadmill-sprint', 'treadmill') // not in the gym
  ],
  workouts: [
    fixtureWorkout('bench', { date: '2026-11-16', sets: 3, reps: 5, weight: '160', unit: 'lbs' }),
    fixtureWorkout('bench', { date: '2026-11-23', sets: 3, reps: 5, weight: '165', unit: 'lbs' }),
    fixtureWorkout('squat', { date: '2026-11-23', sets: 3, reps: 8, weight: '100', unit: 'kg' }),
    fixtureWorkout('pullup', { date: '2026-11-23', sets: 3, reps: 8 }),
    fixtureWorkout('bench', { date: '2026-12-30', sets: 3, reps: 5, weight: '300', unit: 'lbs' }) // after "today": ignored
  ]
})

export const fixtureProfile = (): GymProfile => ({
  unit: 'lbs',
  daysPerWeek: 3,
  sessionMinutes: 60,
  bodyweight: null,
  equipment: {
    barbell: { unit: 'lbs', min: 45, step: 5 },
    bench: {},
    pull_up_bar: {}
  },
  mustInclude: [],
  avoid: []
})

/** 175 x 5 is a max of about 204; the last bench (165 x 5) is about 192.5, and 4 weeks allow about 208. */
export const fixtureGoal = (): Goal => ({ exerciseId: fixtureId('bench'), weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 4 })

export const fixtureToday = (): Date => new Date(2026, 10, 26)

/**
 * A person who filled in everything, with PRIVATE in every text and every field that must stay on their device. Some of
 * those fields aren't in the types: a later version, or a bug, could still put them there.
 */
export const privatePerson = (): { goal: Goal, profile: GymProfile, rows: PlanRows, today: Date } => {
  const note = 'PRIVATE'
  const rows = fixtureRows()
  rows.exercises.push(
    { _id: fixtureId('assisted-pullup'), name: 'Assisted pull-up' },
    { _id: fixtureId('mine'), name: 'PRIVATE knee rehab press', custom: true, description: note },
    { _id: fixtureId('no-go'), name: 'PRIVATE no-go' }
  )
  rows.exerciseMuscle.push(link('mine', 'quads', 100), link('assisted-pullup', 'lats', 100))
  rows.exerciseEquipment.push(needs('mine', 'machine'), needs('assisted-pullup', 'assisted_machine'))
  rows.workouts = rows.workouts.map(workout => ({ ...workout, note }))
  rows.bodyWeights = [{ _id: crypto.randomUUID(), date: '2026-11-20', weight: '180', unit: 'lbs', source: note }]
  const base = fixtureProfile()
  const machine = { equipment: 'machine', name: 'PRIVATE clinic machine', unit: 'lbs' as const, min: 10, step: 10, max: 200, addOns: [5], note }
  const belt = { equipment: 'dip_belt', name: 'PRIVATE belt', unit: 'lbs' as const, min: 5, step: 5, max: 100, note }
  const extras = { name: note, email: note, notes: note, cycle: { start: '2026-11-01', note } }
  const noted = <Fields extends object>(fields: Fields) => ({ ...fields, note })
  const profile = {
    ...base,
    ...extras,
    height: { amount: 177.77, unit: 'cm' as const },
    bodyweight: noted({ amount: 190, unit: 'lbs' as const }),
    style: ['full-body'],
    trainingDays: [1, 3, 5],
    setsPerExercise: noted({ min: 1, max: 5 }),
    minDaysPerMuscle: 2,
    firstExercise: fixtureId('pullup'),
    otherTraining: [noted({ dayOfWeek: 6, activity: 'run' }), { dayOfWeek: 2, activity: 'PRIVATE physio' }],
    equipment: {
      ...base.equipment,
      barbell: noted({ unit: 'lbs' as const, min: 45, step: 5 }),
      machine: noted({ unit: 'lbs' as const, min: 10, step: 10, max: 200 }),
      assisted_machine: { unit: 'lbs' as const, min: 10, step: 10, max: 180, assisted: true }
    },
    machines: { [fixtureId('mine')]: machine },
    repMaxes: { [fixtureId('pullup')]: 12, [fixtureId('no-go')]: 3 },
    addedWeight: { [fixtureId('pullup')]: belt },
    assistedVersions: { [fixtureId('assisted-pullup')]: fixtureId('pullup') },
    mustInclude: [fixtureId('pullup'), fixtureId('no-go')],
    prefer: [fixtureId('squat'), fixtureId('no-go')],
    avoid: [fixtureId('no-go')],
    deloadEvery: 4,
    phases: [noted({ phase: 'cut' as const, from: '2026-11-01' as const, to: '2027-03-01' as const })]
  }
  return { goal: noted({ ...fixtureGoal(), startDate: '2026-11-30' as const }), profile, rows, today: fixtureToday() }
}
