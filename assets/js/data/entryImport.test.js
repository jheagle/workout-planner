/**
 * @jest-environment node
 */
import { setUp } from 'test-filesystem'
import { entriesToText } from '#core/logging/entriesToText.ts'
import { textToEntries } from '#core/logging/textToEntries.ts'
import { importEntries } from './entryImport.js'
import { query, quote } from './index.js'
import { createTestDatabase } from './testDatabase.js'

const databasePath = 'entry-import-test-database/'
setUp.setDefaults(databasePath)

let ids
beforeEach(async () => {
  await setUp.beforeEach()
  const { exercises } = await createTestDatabase(databasePath)
  ids = Object.fromEntries(exercises.map(({ name, _id }) => [name, _id]))
})
afterEach(setUp.afterEach)

const entry = (order, values) => ({
  _id: crypto.randomUUID(),
  exercise_id: ids.Squat,
  date: '2024-06-05',
  type: 'strength',
  order,
  saved_at: `2024-06-05T15:0${order}:00.000Z`,
  sets: 3,
  reps: 5,
  weight: { amount: 52.5, unit: 'kg' },
  ...values
})
const storedOn = async date => (await query(`read workouts where date = ${quote(date)}`))[0].sort((a, b) => a.order - b.order)

test('a copied workout is added after what the day already has, in the order it was logged', async () => {
  const hold = entry(2, { exercise_id: ids.Deadlift, reps: undefined, sets: 1, seconds: 30, weight: null })
  const squat = entry(1, { rir: 0 })
  const { entries } = textToEntries(entriesToText([hold, squat]))
  const { added, skipped, changed } = await importEntries(query, quote, entries)
  expect([added.length, skipped, changed.length]).toEqual([2, 0, 0])
  const rows = await storedOn('2024-06-05')
  expect(rows).toHaveLength(5)
  expect(rows[3]).toEqual({ _id: squat._id, exercise_id: ids.Squat, date: '2024-06-05', type: 'strength', order: 3, saved_at: '2024-06-05T15:01:00.000Z', sets: 3, reps: 5, rir: 0, weight: '52.5', unit: 'kg' })
  expect(rows[4]).toEqual({ _id: hold._id, exercise_id: ids.Deadlift, date: '2024-06-05', type: 'strength', order: 4, saved_at: '2024-06-05T15:02:00.000Z', sets: 1, seconds: 30 })
})

test('importing again adds only what is new', async () => {
  const first = entry(1)
  await importEntries(query, quote, [first])
  const result = await importEntries(query, quote, [first, entry(2)])
  expect([result.added.length, result.skipped]).toEqual([1, 1])
  expect(await storedOn('2024-06-05')).toHaveLength(5)
})

test('an entry changed on the phone after it was imported is reported, not changed', async () => {
  const first = entry(1)
  await importEntries(query, quote, [first])
  const { added, changed } = await importEntries(query, quote, [{ ...first, reps: 8 }])
  expect(added).toEqual([])
  expect(changed).toMatchObject([{ name: 'Squat', reps: 8 }])
  expect((await storedOn('2024-06-05'))[3].reps).toBe(5)
})

test('a dry run reports the same and adds nothing', async () => {
  const { added } = await importEntries(query, quote, [entry(1)], { dryRun: true })
  expect(added).toMatchObject([{ name: 'Squat', order: 3 }])
  expect(await storedOn('2024-06-05')).toHaveLength(3)
})

test('an exercise the database does not have stops the import before anything is added', async () => {
  const entries = [entry(1), entry(2, { exercise_id: crypto.randomUUID() })]
  await expect(importEntries(query, quote, entries)).rejects.toThrow('nothing was added')
  expect(await storedOn('2024-06-05')).toHaveLength(3)
})

test('an exercise added on the phone comes with its entries, once', async () => {
  const own = { _id: crypto.randomUUID(), name: "Farmer's walk" }
  const copied = textToEntries(entriesToText([entry(1, { exercise_id: own._id })], [own]))
  const importCopied = options => importEntries(query, quote, copied.entries, { exercises: copied.exercises, ...options })
  const stored = async () => (await query(`read exercises where _id = ${quote(own._id)}`))[0]

  expect((await importCopied({ dryRun: true })).newExercises).toEqual([own])
  expect(await stored()).toEqual([])
  const { added, newExercises } = await importCopied()
  expect([added[0].name, newExercises]).toEqual([own.name, [own]])
  expect(await stored()).toEqual([{ ...own, custom: true }])
  expect(await importCopied()).toMatchObject({ added: [], skipped: 1, newExercises: [] })
})

test('the muscles picked on the phone come along, also when the exercise was imported before', async () => {
  const [[{ _id: muscle }]] = await query("read muscles where key = 'chest'")
  const own = { _id: crypto.randomUUID(), name: 'Cable row' }
  const withMuscle = { ...own, muscles: [{ _id: muscle, rank: 100 }] }
  const line = entry(1, { exercise_id: own._id })
  const importWith = (exercise, options) => importEntries(query, quote, [line], { exercises: textToEntries(entriesToText([line], [exercise])).exercises, ...options })
  const links = async () => (await query(`read exercise_muscle where exercise_id = ${quote(own._id)}`))[0]

  await importWith(own)
  expect(await links()).toEqual([])
  expect((await importWith(withMuscle, { dryRun: true })).newMuscles).toHaveLength(1)
  expect(await links()).toEqual([])
  await importWith(withMuscle)
  expect(await links()).toEqual([{ _id: expect.any(String), exercise_id: own._id, muscle_id: muscle, muscle_rank: 100 }])
  expect((await importWith(withMuscle)).newMuscles).toEqual([])
  expect(await links()).toHaveLength(1)
})

test('a muscle the database does not have stops the import', async () => {
  const own = { _id: crypto.randomUUID(), name: 'Cable row', muscles: [{ _id: crypto.randomUUID(), rank: 100 }] }
  await expect(importEntries(query, quote, [entry(1, { exercise_id: own._id })], { exercises: [own] })).rejects.toThrow('nothing was added: muscle')
  expect(await storedOn('2024-06-05')).toHaveLength(3)
})

test('a new exercise with the name of another stops the import', async () => {
  const own = { _id: crypto.randomUUID(), name: 'squat' }
  await expect(importEntries(query, quote, [entry(1, { exercise_id: own._id })], { exercises: [own] })).rejects.toThrow('another exercise named squat')
  expect(await storedOn('2024-06-05')).toHaveLength(3)
})
