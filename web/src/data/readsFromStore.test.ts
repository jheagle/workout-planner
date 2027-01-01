import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Row } from '../../../core/src/changes/types'
import { testEntry } from '../test/testEntry'
import { testShared } from '../test/testShared'
import { saveEntry } from './entries/saveEntry'
import { exportCsv } from './backup/exportCsv'
import { readLoggingExercises } from './exercises/readLoggingExercises'
import { saveExercise } from './exercises/saveExercise'
import { updateExercise } from './exercises/updateExercise'
import { readMusclePriority } from './plan/readMusclePriority'
import { readPlannedDays } from './plan/readPlannedDays'
import { readWorkoutToDo } from './plan/readWorkoutToDo'
import { readPastWorkouts } from './progress/readPastWorkouts'
import { readProgress } from './progress/readProgress'
import { fetchSharedData } from './shared/fetchSharedData'
import { userStore } from './store/userStore'

vi.mock('./shared/fetchSharedData', () => ({ fetchSharedData: vi.fn() }))

const BENCH = testEntry().exercise_id
const put = async (table: string, row: Record<string, unknown>): Promise<void> => {
  await (await userStore()).save([{ table, put: { _id: crypto.randomUUID(), ...row } }])
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.mocked(fetchSharedData).mockResolvedValue(testShared)
})

test('a new user has every exercise, and nothing of anyone else', async () => {
  const [benchPress, pullUps] = testShared.exercises
  const muscles = testShared.exerciseMuscle.map(({ muscle_id, muscle_rank }) => ({ _id: muscle_id, rank: muscle_rank }))
  expect(await readLoggingExercises('2026-12-24')).toEqual([{ ...benchPress, muscles, equipment: testShared.equipment.map(({ _id }) => _id), searchWords: 'Chest chest pecs pectorals Barbell' }, { ...pullUps, equipment: [], searchWords: '' }])
  expect(await readPlannedDays('2026-12-24')).toEqual([])
  expect(await readMusclePriority(new Date(2026, 11, 24))).toEqual([])
  expect(await readProgress()).toEqual({ unit: 'kg', bodyWeight: [], lifts: [], activeDays: { lifting: [], other: [] }, muscles: [{ name: 'Chest', weeks: [] }] })
})

test('the last session is from before today', async () => {
  await put('workouts', { exercise_id: BENCH, date: '2026-12-14', sets: 1, reps: 5, weight: '185', unit: 'lbs' })
  await saveEntry(testEntry({ date: '2026-12-24' }))
  expect((await readLoggingExercises('2026-12-24'))[0]?.lastSession).toEqual({ date: '2026-12-14', lines: [{ sets: 1, reps: 5, weight: { amount: 185, unit: 'lbs' } }] })
})

test("the charts have the user's history and what they just logged", async () => {
  for (const date of ['2026-12-07', '2026-12-14']) await put('workouts', { exercise_id: BENCH, date, sets: 3, reps: 5, weight: '100', unit: 'kg' })
  await put('body_weights', { date: '2026-12-01', weight: '74', unit: 'kg' })
  await put('activities', { date: '2026-12-20', type: 'run', seconds: 1800 })
  await put('machine_changes', { exercise_id: BENCH, date: '2026-12-14' })
  await saveEntry(testEntry({ date: '2026-12-21' }))
  expect(await readProgress()).toMatchObject({
    bodyWeight: [{ date: '2026-12-01', amount: 74 }],
    lifts: [{ name: 'Bench Press', points: [{ date: '2026-12-07' }, { date: '2026-12-14' }, { date: '2026-12-21' }], newMachine: ['2026-12-14'] }],
    activeDays: { lifting: ['2026-12-07', '2026-12-14', '2026-12-21'], other: ['2026-12-20'] },
    muscles: [{ name: 'Chest', weeks: [{ sets: 3 }, { sets: 3 }, { sets: 3 }] }]
  })
})

test("gives the active plan's next days", async () => {
  const plan = crypto.randomUUID()
  await (await userStore()).save([{ table: 'plans', put: { _id: plan, created: '2026-12-08', status: 'active' } as Row }])
  await put('planned_workouts', { plan_id: plan, date: '2026-12-28', week: 3, kind: 'build', exercise_id: BENCH, sets: 3, reps: 5, order: 1 })
  expect(await readPlannedDays('2026-12-24')).toEqual([{ date: '2026-12-28', week: 3, kind: 'build', exercises: [{ exercise_id: BENCH, name: 'Bench Press', sets: 3, reps: 5 }], focus: ['chest'] }])
})

test('a muscle rests after it was trained, and is ready again three days later', async () => {
  await saveEntry(testEntry({ date: '2026-12-21' }))
  expect(await readMusclePriority(new Date(2026, 11, 22))).toMatchObject([{ name: 'Chest', daysSinceLastWorked: 1, weeklySets: 3, needsPriority: false }])
  expect(await readMusclePriority(new Date(2026, 11, 24))).toMatchObject([{ needsPriority: true }])
})

test("the user's own exercise has its name everywhere", async () => {
  const { _id, name } = await saveExercise('Cable row')
  for (const date of ['2026-12-07', '2026-12-14', '2026-12-21'] as const) await saveEntry(testEntry({ exercise_id: _id, date }))
  expect(await readLoggingExercises('2026-12-24')).toContainEqual(expect.objectContaining({ _id, name, lastSession: expect.anything() as unknown }))
  expect((await readProgress()).lifts).toMatchObject([{ name }])
  expect(await exportCsv()).toContain(`2026-12-21,strength,${name},`)
})

test("the muscles picked for the user's own exercise count everywhere", async () => {
  const [{ _id: chest } = { _id: crypto.randomUUID() }] = testShared.muscles
  const { _id } = await saveExercise('Cable fly')
  await updateExercise(_id, 'Cable fly', [{ _id: chest, rank: 50 }])
  await saveEntry(testEntry({ exercise_id: _id, date: '2026-12-21' }))
  expect(await readLoggingExercises('2026-12-24')).toContainEqual(expect.objectContaining({ _id, muscles: [{ _id: chest, rank: 50 }] }))
  expect(await readMusclePriority(new Date(2026, 11, 22))).toMatchObject([{ weeklySets: 1.5, daysSinceLastWorked: 1 }])
  expect((await readProgress()).muscles).toMatchObject([{ weeks: [{ sets: 1.5 }] }])
})

test('one that has joined the shared list since is there once', async () => {
  const own = await saveExercise('Cable row')
  vi.mocked(fetchSharedData).mockResolvedValue({ ...testShared, exercises: [{ _id: own._id, name: 'Seated cable row' }] })
  expect(await readLoggingExercises('2026-12-24')).toEqual([{ _id: own._id, name: 'Seated cable row', equipment: [], searchWords: '' }])
})

test('past workouts are the ones from before today, with the names of the exercises', async () => {
  await put('workouts', { exercise_id: BENCH, date: '2026-12-14', sets: 1, reps: 5, weight: '185', unit: 'lbs' })
  await saveEntry(testEntry({ date: '2026-12-24' }))
  const { workouts, names } = await readPastWorkouts('2026-12-24')
  expect(workouts).toEqual([{ date: '2026-12-14', exercises: [{ exercise_id: BENCH, lines: [{ sets: 1, reps: 5, weight: { amount: 185, unit: 'lbs' } }] }] }])
  expect(names.get(BENCH)).toBe(testShared.exercises.find(({ _id }) => _id === BENCH)?.name)
})

test('a planned exercise and one done again say what they are done with, when the name does not', async () => {
  const [barbell] = testShared.equipment
  vi.mocked(fetchSharedData).mockResolvedValue({ ...testShared, equipment: barbell ? [{ ...barbell, key: 'barbell' }] : [] })
  const plan = crypto.randomUUID()
  await put('plans', { _id: plan, created: '2026-12-08', status: 'active' })
  await put('planned_workouts', { plan_id: plan, date: '2026-12-28', week: 3, kind: 'build', exercise_id: BENCH, sets: 3, reps: 5, order: 1 })
  await saveEntry(testEntry({ date: '2026-12-21' }))
  expect((await readPlannedDays('2026-12-24'))[0]?.exercises).toMatchObject([{ name: 'Bench Press', equipment: 'Barbell' }])
  for (const started of [{ from: 'plan', date: '2026-12-28' }, { from: 'past', date: '2026-12-21' }] as const) {
    expect((await readWorkoutToDo(started))?.exercises).toMatchObject([{ name: 'Bench Press', equipment: 'Barbell' }])
  }
})
