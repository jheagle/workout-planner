/**
 * WP-60: one kind of primary key, a UUID, for every record. The first rows were written by hand with numbers (the 14
 * muscles, 3 exercises and 6 workouts the app started with) and later reference rows with readable names (equipment
 * 'barbell', muscle 'chest_upper', category 'upper'), while every row added since got a generated UUID.
 *
 * Reference data (muscles, equipment, categories) keeps its readable name as `key`: code, imports and the planner use
 * the key, never the id or the display name, so names can be translated (APP-9).
 *
 * Every record with an id to change, and every record that links to one, is read whole, dropped and created again
 * with the new ids: json-fs-query's `alter` can't make a field `auto` or add a unique key, and deleting a row whose
 * text id is stored as a number leaves it in the primary key's index (json-fs-query 3.7.0), so rows can't be replaced
 * one at a time. Plans and planned workouts keep their records; only their links are updated.
 *
 * Not all or nothing across records: run it on a database that's in git (database/ is), so a failure can be undone
 * with `git checkout database/`.
 * @module uuidPrimaryKeys
 */
import { randomUUID } from 'node:crypto'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Keys for the 14 muscles the app started with (number ids), short like the region keys that point at them
 * (chest_upper, delt_front, traps_upper). Fixed here, as they were on 2026-12-17.
 */
export const startingMuscleKeys = {
  1: 'abs',
  2: 'biceps',
  3: 'calves',
  4: 'delts',
  5: 'erector_spinae',
  6: 'forearms',
  7: 'glutes',
  8: 'hamstrings',
  9: 'lats',
  10: 'obliques',
  11: 'chest',
  12: 'quads',
  13: 'traps',
  14: 'triceps'
}

/**
 * The records rebuilt, in the order they're created (a record before the ones that link to it), as they were on
 * 2026-12-17 apart from the new `key` and `auto` ids.
 */
const SCHEMAS = {
  exercises: '_id string auto, name string, description string optional, custom boolean optional, primary key (_id)',
  muscles: '_id string auto, key string, name string, alias string optional, image string optional, ' +
    'parent_id string optional, primary key (_id), unique (key)',
  equipment: '_id string auto, key string, name string, primary key (_id), unique (key)',
  categories: '_id string auto, key string, name string, kind string, primary key (_id), unique (key)',
  workouts: '_id string auto, exercise_id string, reps int optional, sets int optional, note string optional, ' +
    'order int, date string, weight string optional, unit string optional, seconds int optional, ' +
    'source string optional, primary key (_id), index (date), foreign key (exercise_id) references exercises (_id)',
  exercise_muscle: '_id string auto, exercise_id string, muscle_id string, muscle_rank int, primary key (_id), ' +
    'foreign key (exercise_id) references exercises (_id), foreign key (muscle_id) references muscles (_id)',
  exercise_equipment: '_id string auto, exercise_id string, equipment_id string, primary key (_id), ' +
    'foreign key (exercise_id) references exercises (_id), foreign key (equipment_id) references equipment (_id)',
  exercise_category: '_id string auto, exercise_id string, category_id string, primary key (_id), ' +
    'foreign key (exercise_id) references exercises (_id), foreign key (category_id) references categories (_id)'
}

/** Rows per insert statement, to keep each statement a reasonable size. */
const BATCH = 500

/**
 * Whether a value is a UUID.
 * @param {*} value
 * @returns {boolean}
 */
const isUuid = value => typeof value === 'string' && UUID.test(value)

/**
 * A row's values as query assignments, leaving out missing ones.
 * @param {Object} row
 * @param {function(*): string} quote
 * @returns {string}
 */
const assignments = (row, quote) => Object.entries(row)
  .filter(([, value]) => value !== undefined && value !== null)
  .map(([field, value]) => `${field} = ${typeof value === 'string' ? quote(value) : String(value)}`)
  .join(', ')

/**
 * Insert rows, a batch per statement.
 * @param {function(string): Promise<Array>} query
 * @param {function(*): string} quote
 * @param {string} record
 * @param {Object[]} rows
 */
const insertAll = async (query, quote, record, rows) => {
  for (let start = 0; start < rows.length; start += BATCH) {
    const batch = rows.slice(start, start + BATCH)
    await query(`insert ${record} values ${batch.map(row => `(${assignments(row, quote)})`).join(', ')}`)
  }
}

/**
 * New ids for a record's rows: a UUID stays, anything else gets a new one. Keyed by the old id as text, since the
 * links stored number ids as text ('11') and some rows as numbers.
 * @param {Object[]} rows
 * @returns {Map<string, string>}
 */
const newIds = rows => new Map(rows.map(row => [String(row._id), isUuid(row._id) ? row._id : randomUUID()]))

/**
 * The new id for an old one, failing on an id the record doesn't have (a link to a missing row).
 * @param {Map<string, string>} ids
 * @param {*} old
 * @param {string} what - for the error
 * @returns {string}
 */
const mapped = (ids, old, what) => {
  const id = ids.get(String(old))
  if (!id) throw new Error(`WP-60: ${what} ${old} is not a known id`)
  return id
}

/**
 * The migration: every row of every record ends with a UUID `_id`, and every link with the new ids.
 * @param {function(string): Promise<Array>} query - json-fs-query's query, configured for the database
 * @param {function(*): string} quote - json-fs-query's quote
 * @returns {Promise<Object<string, number>>} how many ids changed in each record
 */
export const uuidPrimaryKeys = async (query, quote) => {
  const read = async record => (await query(`read ${record}`))[0]
  const rows = {}
  for (const record of [...Object.keys(SCHEMAS), 'planned_workouts', 'plans']) rows[record] = await read(record)

  const ids = {
    exercises: newIds(rows.exercises),
    muscles: newIds(rows.muscles),
    equipment: newIds(rows.equipment),
    categories: newIds(rows.categories),
    workouts: newIds(rows.workouts)
  }
  const exercise = old => mapped(ids.exercises, old, 'exercise')
  const muscle = old => mapped(ids.muscles, old, 'muscle')
  const equipment = old => mapped(ids.equipment, old, 'equipment')
  const optional = (old, map) => old === undefined || old === null ? undefined : map(old)

  const rebuilt = {
    exercises: rows.exercises.map(row => ({ ...row, _id: exercise(row._id) })),
    muscles: rows.muscles.map(row => ({
      ...row,
      _id: muscle(row._id),
      key: startingMuscleKeys[row._id] ?? String(row._id),
      parent_id: optional(row.parent_id, muscle)
    })),
    equipment: rows.equipment.map(row => ({ ...row, _id: equipment(row._id), key: String(row._id) })),
    categories: rows.categories.map(row => ({ ...row, _id: mapped(ids.categories, row._id, 'category'), key: String(row._id) })),
    workouts: rows.workouts.map(row => ({ ...row, _id: mapped(ids.workouts, row._id, 'workout'), exercise_id: exercise(row.exercise_id) })),
    exercise_muscle: rows.exercise_muscle.map(row => ({ ...row, exercise_id: exercise(row.exercise_id), muscle_id: muscle(row.muscle_id) })),
    exercise_equipment: rows.exercise_equipment.map(row => ({ ...row, exercise_id: exercise(row.exercise_id), equipment_id: equipment(row.equipment_id) })),
    exercise_category: rows.exercise_category.map(row => ({
      ...row,
      exercise_id: exercise(row.exercise_id),
      category_id: mapped(ids.categories, row.category_id, 'category')
    }))
  }

  // Every link is mapped before anything is dropped, so a link to a missing row stops the migration with nothing changed
  const order = Object.keys(SCHEMAS)
  for (const record of [...order].reverse()) await query(`drop ${record}`)
  for (const record of order) {
    await query(`create ${record} (${SCHEMAS[record]})`)
    await insertAll(query, quote, record, rebuilt[record])
  }

  // Plans and their workouts name exercises, and planned workouts their equipment by its old readable id
  for (const row of rows.plans) {
    const goal = exercise(row.goal_exercise_id)
    if (goal !== row.goal_exercise_id) await query(`update plans set goal_exercise_id = ${quote(goal)} where _id = ${quote(row._id)}`)
  }
  for (const row of rows.planned_workouts) {
    const exerciseId = exercise(row.exercise_id)
    const equipmentId = optional(row.equipment_id, equipment)
    if (exerciseId === row.exercise_id && equipmentId === row.equipment_id) continue
    const values = [`exercise_id = ${quote(exerciseId)}`]
    if (equipmentId !== undefined) values.push(`equipment_id = ${quote(equipmentId)}`)
    await query(`update planned_workouts set ${values.join(', ')} where _id = ${quote(row._id)}`)
  }

  const changed = map => [...map].filter(([old, id]) => old !== id).length
  return Object.fromEntries(Object.entries(ids).map(([record, map]) => [record, changed(map)]))
}
