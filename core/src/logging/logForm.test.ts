import { expect, test } from 'vitest'
import { latestSession } from './latestSession.ts'
import { lineFields } from './lineFields.ts'
import { readLine } from './readLine.ts'
import { startingLine } from './startingLine.ts'
import type { LineFields, LoggedEntry, LoggedLine, LoggingExercise } from './types.ts'

const BENCH = '11111111-1111-4111-8111-111111111111'
const SQUAT = '22222222-2222-4222-8222-222222222222'
const line = (reps: number): LoggedLine => ({ sets: 3, reps, weight: { amount: 150, unit: 'lbs' } })
const entry = (reps: number, date: LoggedEntry['date'], exercise_id: LoggedEntry['exercise_id'] = BENCH): LoggedEntry =>
  ({ ...line(reps), exercise_id, date, type: 'strength' })
const bench: LoggingExercise = { _id: BENCH, name: 'Bench Press', lastSession: { date: '2026-12-19', lines: [line(8)] } }
const fields: LineFields = { weight: '150', unit: 'lbs', sets: '3', count: '10', timed: false }

test('the last session is the newest one, imported or still on the phone, but never today', () => {
  const today = '2026-12-24'
  expect(latestSession(bench, [], today)).toEqual(bench.lastSession)
  const entries = [entry(1, '2026-12-20'), entry(5, '2026-12-22'), entry(6, '2026-12-22'), entry(7, today), entry(9, '2026-12-23', SQUAT)]
  expect(latestSession(bench, entries, today)).toEqual({ date: '2026-12-22', lines: [line(5), line(6)] })
  expect(latestSession(bench, [entry(1, '2026-12-01')], today)).toEqual(bench.lastSession)
  expect(latestSession(bench, [], '2026-12-19')).toBeUndefined()
  expect(latestSession({ _id: SQUAT, name: 'Squat' }, [], today)).toBeUndefined()
})

test('the same day imported and on the phone gives the fuller one', () => {
  const both = [entry(8, '2026-12-19'), entry(6, '2026-12-19')]
  expect(latestSession(bench, both, '2026-12-24')?.lines).toHaveLength(2)
  expect(latestSession(bench, both.slice(0, 1), '2026-12-24')).toEqual(bench.lastSession)
})

test('starts from the matching line of last time, then from the line just logged', () => {
  const last = { date: '2026-12-19', lines: [line(10), line(8)] } as const
  const session = { ...last, lines: [...last.lines] }
  expect(startingLine(session, [])).toEqual(line(10))
  expect(startingLine(session, [line(12)])).toEqual(line(8))
  // One more set is likelier than three
  expect(startingLine(session, [line(12), line(9)])).toEqual({ ...line(9), sets: 1 })
  expect(startingLine(undefined, [line(12)])).toEqual({ ...line(12), sets: 1 })
  expect(startingLine(undefined, [])).toBeUndefined()
})

test('a line goes into the fields and comes back the same', () => {
  const lines: LoggedLine[] = [line(10), { sets: 2, reps: 8, weight: null }, { sets: 1, seconds: 45, weight: null },
    { sets: 1, seconds: 30, weight: { amount: 22.5, unit: 'kg' } }]
  for (const logged of lines) expect(readLine(lineFields(logged, 'kg'))).toEqual({ line: logged })
  expect(lineFields(undefined, 'kg')).toEqual({ weight: '', unit: 'kg', sets: '1', count: '', timed: false })
})

test('reads a comma, and no weight or 0 as bodyweight', () => {
  expect(readLine({ ...fields, weight: ' 22,5 ' })).toEqual({ line: { sets: 3, reps: 10, weight: { amount: 22.5, unit: 'lbs' } } })
  for (const weight of ['', '0']) expect(readLine({ ...fields, weight })).toEqual({ line: { sets: 3, reps: 10, weight: null } })
})

test('says what to fix', () => {
  for (const weight of ['heavy', '-5', '1.2.3', '.', '1e3']) expect(readLine({ ...fields, weight })).toEqual({ problem: 'weight' })
  for (const sets of ['', '0', '2.5']) expect(readLine({ ...fields, sets })).toEqual({ problem: 'sets' })
  expect(readLine({ ...fields, count: '' })).toEqual({ problem: 'reps' })
  expect(readLine({ ...fields, count: '', timed: true })).toEqual({ problem: 'seconds' })
})

test('keeps the reps in reserve of a set, but not of a hold, and never fills them in', () => {
  expect(readLine({ ...fields, rir: 0 })).toEqual({ line: { ...line(10), rir: 0 } })
  expect(readLine({ ...fields, timed: true, rir: 2 })).toEqual({ line: { sets: 3, seconds: 10, weight: { amount: 150, unit: 'lbs' } } })
  expect(lineFields({ ...line(10), rir: 1 }, 'lbs')).toEqual(fields)
})
