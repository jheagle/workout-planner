import fs from 'node:fs/promises'
import path from 'node:path'
import { configure, create, query, quote } from 'json-fs-query'

/** Rows inserted so far, by record, with their generated ids. */
export type InsertedRows = Record<string, Record<string, unknown>[]>

/** A field value, or a function that reads it from the rows inserted so far (for a generated id). */
export type SeedValue = string | number | boolean | ((inserted: InsertedRows) => string)

/** The rows to insert, by record. */
export type SeedRows = Record<string, Record<string, SeedValue>[]>

/** The real database, whose record files give the test database its schema. */
export const realDatabase = path.resolve(import.meta.dirname, '../../../database')

/**
 * The _id of the inserted row in a record whose field has this value: ids are generated on insert (json-fs-query's
 * `auto` replaces any _id given), so rows refer to each other through this.
 * @param record - The record to look in, e.g. 'exercises'.
 * @param value - The value to find.
 * @param field - The field to match on.
 */
export const idOf = (record: string, value: string, field = 'name') => (inserted: InsertedRows): string => {
  const row = inserted[record]?.find(each => each[field] === value)
  if (row === undefined) {
    throw new Error(`No ${record} row with ${field} = ${value} was inserted before this one`)
  }
  return String(row._id)
}

/**
 * The _id of the exercise with this name, once it's inserted.
 * @param name - The exercise's name.
 */
export const exercise = (name: string) => idOf('exercises', name)

/**
 * The rows every test database starts with: the app's original seed data (14 muscles, 3 exercises each linked to one
 * muscle, and 6 workouts on 2024-06-02 and 2024-06-05). Fixed here, so tests never depend on the real database/,
 * which changes with every workout logged. Taken from assets/js/data/testDatabase.js.
 */
export const seedRows: SeedRows = {
  muscles: [
    { _id: '1', name: 'Abdominal', alias: 'abs', image: '../img/abdominals.jpg' },
    { _id: '2', name: 'Biceps', alias: '', image: '' },
    { _id: '3', name: 'Calves', alias: '', image: '' },
    { _id: '4', name: 'Deltoids', alias: 'shoulders', image: '' },
    { _id: '5', name: 'Erector Spinae', alias: 'mid back, along spine', image: '' },
    { _id: '6', name: 'Forearms', alias: '', image: '' },
    { _id: '7', name: 'Gluteus Maximus', alias: 'glutes', image: '' },
    { _id: '8', name: 'Hamstrings', alias: '', image: '' },
    { _id: '9', name: 'Latissimus Dorsi', alias: 'outer lower back', image: '' },
    { _id: '10', name: 'Obliques', alias: 'outer abs', image: '' },
    { _id: '11', name: 'Pectorals', alias: 'chest', image: '' },
    { _id: '12', name: 'Quadriceps', alias: 'quads', image: '' },
    { _id: '13', name: 'Trapezius', alias: 'upper back', image: '' },
    { _id: '14', name: 'Triceps', alias: '', image: '' }
  ],
  exercises: [
    { name: 'Bench Press', description: '' },
    { name: 'Deadlift', description: '' },
    { name: 'Squat', description: '' }
  ],
  exercise_muscle: [
    { exercise_id: exercise('Bench Press'), muscle_id: '11', muscle_rank: 100 },
    { exercise_id: exercise('Deadlift'), muscle_id: '8', muscle_rank: 100 },
    { exercise_id: exercise('Squat'), muscle_id: '12', muscle_rank: 100 }
  ],
  workouts: [
    { exercise_id: exercise('Bench Press'), weight: '115', unit: 'lbs', reps: 10, sets: 3, note: '', order: 0, date: '2024-06-02' },
    { exercise_id: exercise('Deadlift'), weight: '155', unit: 'lbs', reps: 10, sets: 3, note: '', order: 1, date: '2024-06-02' },
    { exercise_id: exercise('Squat'), weight: '155', unit: 'lbs', reps: 10, sets: 3, note: '', order: 2, date: '2024-06-02' },
    { exercise_id: exercise('Bench Press'), weight: '120', unit: 'lbs', reps: 10, sets: 3, note: '', order: 0, date: '2024-06-05' },
    { exercise_id: exercise('Deadlift'), weight: '160', unit: 'lbs', reps: 10, sets: 3, note: '', order: 1, date: '2024-06-05' },
    { exercise_id: exercise('Squat'), weight: '160', unit: 'lbs', reps: 10, sets: 3, note: '', order: 2, date: '2024-06-05' }
  ]
}

/**
 * A value as query text: strings quoted, numbers and booleans as they are.
 * @param value - The value to write.
 */
const toValue = (value: string | number | boolean): string => typeof value === 'string' ? quote(value) : String(value)

/**
 * A row as query assignments, function values read from the rows inserted so far.
 * @param row - The row to insert.
 * @param inserted - The rows inserted so far.
 */
const toRow = (row: Record<string, SeedValue>, inserted: InsertedRows): string => {
  const assignments = Object.entries(row)
    .map(([field, value]) => `${field} = ${toValue(typeof value === 'function' ? value(inserted) : value)}`)
  return `(${assignments.join(', ')})`
}

/** A record file's schema, as the real database stores it. */
type RecordFile = { path: string, definition: Parameters<typeof create>[1], keys: Parameters<typeof create>[2] }

/**
 * Build a test database at destination: every record the real database has, with the same fields and keys (read
 * from its record files, so a schema change reaches the tests), holding only the given rows. Configures
 * json-fs-query to use it.
 * Unlike assets/js/data/testDatabase.js this doesn't run the migrations: they still live in the old code, and the
 * real database/ is already migrated. Add them here once they move to core.
 * @param destination - The folder to create the test database in.
 * @param rows - The rows to insert, by record, in an order that keeps the foreign keys valid.
 * @param source - The real database whose schema is copied.
 * @returns The inserted rows by record, with their generated ids.
 */
export const createTestDatabase = async (
  destination: string,
  rows: SeedRows = seedRows,
  source: string = realDatabase
): Promise<InsertedRows> => {
  configure({ databasePath: destination })
  const { entries } = JSON.parse(await fs.readFile(path.join(source, '__RECORDS.json'), 'utf8')) as { entries: string[] }
  for (const file of entries) {
    const { path: name, definition, keys } = JSON.parse(await fs.readFile(path.join(source, file), 'utf8')) as RecordFile
    await create(name, definition, keys)
  }
  const inserted: InsertedRows = {}
  for (const [record, list] of Object.entries(rows)) {
    inserted[record] = list.length
      ? (await query(`insert ${record} values ${list.map(row => toRow(row, inserted)).join(', ')}`))[0] as Record<string, unknown>[]
      : []
  }
  return inserted
}
