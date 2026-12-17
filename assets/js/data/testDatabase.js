import fs from 'fs/promises'
import path from 'path'
import { configure, create, query, quote } from './index.js'
import { migrate } from './migrations.js'

/**
 * A value that is the _id of the exercise with this name, once it's inserted: exercises' ids are generated on insert
 * (json-fs-query's `auto` replaces any _id given), so rows refer to them through this.
 * @param {string} name
 * @returns {function(Object<string, Array<Object>>): string}
 */
export const exercise = name => inserted => inserted.exercises.find(row => row.name === name)._id

/**
 * A value that is the _id of the muscle with this key, once it's inserted (ids are generated, WP-60).
 * @param {string} key - e.g. 'chest'
 * @returns {function(Object<string, Array<Object>>): string}
 */
export const muscle = key => inserted => inserted.muscles.find(row => row.key === key)._id

/**
 * The rows every test database starts with: the app's original seed data (14 muscles, by key, 3 exercises each linked to one
 * muscle, and 6 workouts on 2024-06-02 and 2024-06-05). Fixed here, so tests never depend on the real database/,
 * which changes with every workout logged.
 */
export const seedRows = {
  muscles: [
    { key: 'abs', name: 'Abdominal', alias: 'abs', image: '../img/abdominals.jpg' },
    { key: 'biceps', name: 'Biceps', alias: '', image: '' },
    { key: 'calves', name: 'Calves', alias: '', image: '' },
    { key: 'delts', name: 'Deltoids', alias: 'shoulders', image: '' },
    { key: 'erector_spinae', name: 'Erector Spinae', alias: 'mid back, along spine', image: '' },
    { key: 'forearms', name: 'Forearms', alias: '', image: '' },
    { key: 'glutes', name: 'Gluteus Maximus', alias: 'glutes', image: '' },
    { key: 'hamstrings', name: 'Hamstrings', alias: '', image: '' },
    { key: 'lats', name: 'Latissimus Dorsi', alias: 'outer lower back', image: '' },
    { key: 'obliques', name: 'Obliques', alias: 'outer abs', image: '' },
    { key: 'chest', name: 'Pectorals', alias: 'chest', image: '' },
    { key: 'quads', name: 'Quadriceps', alias: 'quads', image: '' },
    { key: 'traps', name: 'Trapezius', alias: 'upper back', image: '' },
    { key: 'triceps', name: 'Triceps', alias: '', image: '' }
  ],
  // Equipment a saved plan names (WP-60: plans name it by key, planned workouts store its id)
  equipment: [
    { key: 'barbell', name: 'barbell' }
  ],
  exercises: [
    { name: 'Bench Press', description: '' },
    { name: 'Deadlift', description: '' },
    { name: 'Squat', description: '' }
  ],
  exercise_muscle: [
    { exercise_id: exercise('Bench Press'), muscle_id: muscle('chest'), muscle_rank: 100 },
    { exercise_id: exercise('Deadlift'), muscle_id: muscle('hamstrings'), muscle_rank: 100 },
    { exercise_id: exercise('Squat'), muscle_id: muscle('quads'), muscle_rank: 100 }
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

const toValue = value => typeof value === 'string' ? quote(value) : String(value)
// A function value is resolved against the rows inserted so far
const toRow = (row, inserted) => `(${Object.entries(row).map(([field, value]) => `${field} = ${toValue(typeof value === 'function' ? value(inserted) : value)}`).join(', ')})`

/**
 * Build a test database at destination: every record the real database has, with the same fields and keys (read
 * from its record files, so a schema change reaches the tests, then migrated), holding only the given rows. Configures
 * json-fs-query to use it.
 * @param {string} destination - The folder to create the test database in.
 * @param {Object<string, Array<Object>>} [rows=seedRows] - The rows to insert, by record, in an order that keeps the
 * foreign keys valid.
 * @param {string} [source='database/'] - The real database whose schema is copied.
 * @returns {Promise<Object<string, Array<Object>>>} The inserted rows by record (with their generated ids).
 */
export const createTestDatabase = async (destination, rows = seedRows, source = 'database/') => {
  configure({ databasePath: destination })
  const { entries } = JSON.parse(await fs.readFile(path.join(source, '__RECORDS.json'), 'utf8'))
  for (const file of entries) {
    const { path: name, definition, keys } = JSON.parse(await fs.readFile(path.join(source, file), 'utf8'))
    await create(name, definition, keys)
  }
  // Bring the copied schema up to date, so tests see it as migrated even before database/ is
  await migrate(query, quote)
  const inserted = {}
  for (const [record, list] of Object.entries(rows)) {
    inserted[record] = list.length
      ? (await query(`insert ${record} values ${list.map(row => toRow(row, inserted)).join(', ')}`))[0]
      : []
  }
  return inserted
}
