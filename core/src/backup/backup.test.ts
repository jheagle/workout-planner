import { expect, test } from 'vitest'
import type { Row } from '../changes/types.ts'
import type { Workout } from '../records/types.ts'
import { BackupProblem } from './BackupProblem.ts'
import { makeBackup } from './makeBackup.ts'
import { readBackup } from './readBackup.ts'
import { workoutsToCsv } from './workoutsToCsv.ts'

const id = (digit: string) => `${digit.repeat(8)}-1111-4111-8111-111111111111` as Workout['_id']
const squat: Workout = { _id: id('1'), exercise_id: id('a'), date: '2026-12-24', type: 'strength', sets: 3, reps: 5, weight: '100', unit: 'kg', order: 2, saved_at: '2026-12-24T15:00:00.000Z' }
const plank: Workout = { _id: id('2'), exercise_id: id('b'), date: '2026-12-24', sets: 1, seconds: 45, order: 1 }
const now = new Date('2026-12-24T20:00:00Z')

test('a backup reads back the same, tables this app has never heard of too', () => {
  const tables = { workouts: [squat, plank], later: [{ _id: id('3'), anything: [1] } as Row] }
  expect(readBackup(makeBackup(tables, now))).toEqual(tables)
})

test('refuses what is not a whole, sound backup, and says why', () => {
  const text = makeBackup({ workouts: [squat] }, now)
  expect(() => readBackup(text.slice(0, -20))).toThrow(new BackupProblem('incomplete'))
  expect(() => readBackup(' \n')).toThrow(new BackupProblem('empty'))
  expect(() => readBackup(workoutsToCsv([squat], new Map()))).toThrow(new BackupProblem('spreadsheet'))
  for (const other of ['[]', '{"workoutPlanner":1,"entries":[]}', 'null']) expect(() => readBackup(other)).toThrow(new BackupProblem('notBackup'))
  expect(() => readBackup(text.replace('"workoutPlannerBackup": 1', '"workoutPlannerBackup": 2'))).toThrow(new BackupProblem('newer'))
  for (const wrong of [{ _id: 'x' }, { date: 'today' }, { reps: -1 }, { weight: 'heavy' }, { unit: 'stone' }, { exercise_id: 5 }, { type: 'nap' }]) {
    expect(() => readBackup(makeBackup({ workouts: [plank, { ...squat, ...wrong } as Workout] }, now))).toThrow(new BackupProblem('record', { table: 'workouts', record: 2 }))
  }
})

test.each([
  ['body_weights', { date: '2026-12-01', weight: '74', unit: 'kg' }, { weight: undefined }],
  ['activities', { date: '2026-12-01', type: 'run', seconds: 1800 }, { seconds: 'long' }],
  ['plans', { created: '2026-12-08', status: 'active' }, { status: undefined }],
  ['planned_workouts', { plan_id: id('b'), exercise_id: id('a'), date: '2026-12-28', week: 3, kind: 'build', sets: 3, reps: 5, order: 1 }, { sets: undefined }],
  ['machine_changes', { exercise_id: id('a'), date: '2026-08-15' }, { date: 'August' }],
  ['plan_answers', { trainingDays: [1, 4], sessionMinutes: 60 }, { trainingDays: [8] }],
  ['made_plans', {
    plan: { summary: '', weeks: [{ week: 1, days: [] }] },
    goal: { exerciseId: id('a'), weight: { amount: 80, unit: 'kg' }, reps: 5, weeks: 4 },
    schedule: [{ week: 1, startDate: '2026-12-31', kind: 'build' }],
    made: '2026-12-30',
    madeFrom: 'abc'
  }, { schedule: [] }]
])('checks the records of %s', (table, values, wrong) => {
  const row = { _id: id('1'), ...values } as Row
  expect(readBackup(makeBackup({ [table]: [row] }, now))).toEqual({ [table]: [row] })
  expect(() => readBackup(makeBackup({ [table]: [{ ...row, ...wrong }] }, now))).toThrow(new BackupProblem('record', { table, record: 1 }))
})

test('the spreadsheet has names, in the order it was done, and nothing in it runs', () => {
  const names = new Map([[id('a'), 'Squat, "low bar"'], [id('b'), '=1+1']])
  expect(workoutsToCsv([{ ...squat, rir: 0 }, { ...plank, note: 'two\nlines' }], names)).toBe([
    'date,type,exercise,sets,reps,seconds,weight,unit,note,saved_at,reps_in_reserve',
    '2026-12-24,strength,\'=1+1,1,,45,,,"two\nlines",,',
    '2026-12-24,strength,"Squat, ""low bar""",3,5,,100,kg,,2026-12-24T15:00:00.000Z,0',
    ''
  ].join('\r\n'))
})

test.each([
  ['a day that does not exist', { workouts: [{ _id: id('1'), exercise_id: id('1'), date: '2026-13-45' }] }],
  ['a weigh-in on such a day', { body_weights: [{ _id: id('1'), date: '2026-02-30', weight: '80', unit: 'kg' }] }],
  ['a weight without end', { workouts: [{ _id: id('1'), exercise_id: id('1'), weight: '1e999' }] }],
  ['muscles that are not a list', { exercises: [{ _id: id('1'), name: 'My lift', muscles: 5 }] }],
  ['a muscle with no rank', { exercises: [{ _id: id('1'), name: 'My lift', muscles: [{ _id: id('1') }] }] }]
])('refuses %s, which would break a screen', (_what, tables) => {
  expect(() => readBackup(makeBackup(tables, now))).toThrow(new BackupProblem('record', { table: Object.keys(tables)[0] ?? '', record: 1 }))
})

test("takes an exercise of the user's own, with its muscles or without", () => {
  const exercises = [{ _id: id('1'), name: 'My lift', custom: true, muscles: [{ _id: id('1'), rank: 100 }] }, { _id: id('2'), name: 'Other' }]
  expect(readBackup(makeBackup({ exercises }, now))).toEqual({ exercises })
})
