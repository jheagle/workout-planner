/**
 * Changes to the database's records, in order. Each one checks whether it has already run, so `migrate()` can be run
 * any time: on database/ by scripts/migrate.js, and on every test database (testDatabase.js), so tests always see
 * the current schema even before database/ has been migrated.
 * @module migrations
 */
import { readWeightText } from '#core/units/readWeightText.ts'
import { uuidPrimaryKeys } from './uuidPrimaryKeys.js'

/**
 * The fields of a record.
 * @param {function(string): Promise<Array>} query
 * @param {string} record
 * @returns {Promise<string[]>}
 */
const fieldsOf = async (query, record) => {
  const [{ definition }] = await query(`describe ${record}`)
  return definition.map(field => field.name)
}

/**
 * @type {Array<{name: string, applied: function(function): Promise<boolean>, up: function(function, function): Promise<Object>}>}
 */
export const migrations = [
  {
    // WP-8: weights stored as entered, in kg or lbs, and holds in seconds, instead of one text field ('180lbs', '0:30')
    name: '2026-11-26 weight and unit',
    applied: async query => !(await fieldsOf(query, 'workouts')).includes('weight_effort'),
    up: async (query, quote) => {
      const fields = await fieldsOf(query, 'workouts')
      if (!fields.includes('weight')) await query('alter workouts add weight string optional')
      if (!fields.includes('unit')) await query('alter workouts add unit string optional')
      if (!fields.includes('seconds')) await query('alter workouts add seconds int optional')
      const [rows] = await query('read workouts')
      const unread = []
      let converted = 0
      for (const row of rows) {
        const text = (row.weight_effort || '').trim()
        if (!text) continue
        const { weight, seconds } = readWeightText(text)
        const id = quote(String(row._id))
        if (weight) {
          await query(`update workouts set weight = ${quote(String(weight.amount))}, unit = ${quote(weight.unit)} where _id = ${id}`)
        } else if (seconds !== null) {
          await query(`update workouts set seconds = ${seconds} where _id = ${id}`)
        } else {
          // Free text ("bar + 2 25's") goes to the note, so nothing is lost
          const note = row.note ? `${row.note} (${text})` : text
          await query(`update workouts set note = ${quote(note)} where _id = ${id}`)
          unread.push(text)
        }
        converted++
      }
      await query('alter workouts drop weight_effort')
      return { converted, unread }
    }
  },
  {
    // WP-9: bodyweight as dated entries, stored as entered (kg or lbs), from the scale or an import (source)
    name: '2026-12-06 body weights',
    applied: async query => (await query('show records'))[0].includes('body_weights'),
    up: async query => {
      await query('create if not exists body_weights (_id string auto, date string, weight string, unit string, ' +
        'source string optional, primary key (_id))')
      return { created: 'body_weights' }
    }
  },
  {
    // LJS-2: an accepted plan, and its workouts by date. Planned work lives apart from workouts (what was done), so
    // history reads (last session, muscle priority, estimated max) never see a future date
    name: '2026-12-08 plans',
    applied: async query => (await query('show records'))[0].includes('planned_workouts'),
    up: async query => {
      await query('create if not exists plans (_id string auto, created string, status string, start_date string, ' +
        'weeks int, goal_exercise_id string, goal_weight string, goal_unit string, goal_reps int, summary string, ' +
        'model string optional, primary key (_id))')
      await query('create if not exists planned_workouts (_id string auto, plan_id string, date string, week int, ' +
        'kind string, exercise_id string, equipment_id string optional, sets int, reps int, weight string optional, ' +
        'unit string optional, order int, primary key (_id), index (date))')
      return { created: ['plans', 'planned_workouts'] }
    }
  },
  {
    // WP-11: where a workout row came from ('strava', 'garmin'); none for rows logged in the app or the sheet
    name: '2026-12-08 workout source',
    applied: async query => (await fieldsOf(query, 'workouts')).includes('source'),
    up: async query => {
      await query('alter workouts add source string optional')
      return { added: 'workouts.source' }
    }
  },
  {
    // WP-35: true on an exercise a person added in the app, whose name is theirs and never goes to a model. Every
    // exercise already here is from the shared catalog
    name: '2026-12-14 custom exercises',
    applied: async query => (await fieldsOf(query, 'exercises')).includes('custom'),
    up: async query => {
      await query('alter exercises add custom boolean optional')
      return { added: 'exercises.custom' }
    }
  },
  {
    // WP-60: a UUID primary key on every record; muscles, equipment and categories keep their readable name as `key`.
    // A database without these records (a test that builds only a few) has nothing to change
    name: '2026-12-17 uuid primary keys',
    applied: async query => {
      const [records] = await query('show records')
      const needed = ['muscles', 'equipment', 'categories', 'exercises', 'workouts', 'exercise_muscle', 'exercise_equipment',
        'exercise_category', 'planned_workouts', 'plans']
      return !needed.every(record => records.includes(record)) || (await fieldsOf(query, 'muscles')).includes('key')
    },
    up: uuidPrimaryKeys
  },
  {
    // WP-72: when an entry was logged on the phone, so a day can be split into sessions later
    name: '2026-12-18 workout saved at',
    applied: async query => (await fieldsOf(query, 'workouts')).includes('saved_at'),
    up: async query => {
      await query('alter workouts add saved_at string optional')
      return { added: 'workouts.saved_at' }
    }
  },
  {
    // WP-78: the kind of workout, so a day can be shown in groups. A row with none is strength.
    name: '2026-12-21 workout type',
    applied: async query => (await fieldsOf(query, 'workouts')).includes('type'),
    up: async query => {
      await query('alter workouts add type string optional')
      return { added: 'workouts.type' }
    }
  },
  {
    // WP-81: runs, swims, rides and the like, one row an outing. Apart from workouts, where a row is a set of an
    // exercise and the last session, muscle priority and estimated max all read it as one
    name: '2026-12-22 activities',
    applied: async query => (await query('show records'))[0].includes('activities'),
    up: async query => {
      await query('create if not exists activities (_id string auto, date string, type string, setting string optional, ' +
        'meters int optional, seconds int, total_seconds int optional, climb_meters int optional, ' +
        'average_heart_rate int optional, max_heart_rate int optional, calories int optional, training_load int optional, ' +
        'pool_meters int optional, lengths int optional, source string optional, primary key (_id), index (date))')
      return { created: 'activities' }
    }
  },
  {
    // WP-14: reps in reserve, how many more were possible. 0 is to failure; a row with none wasn't asked
    name: '2026-12-26 workout reps in reserve',
    applied: async query => (await fieldsOf(query, 'workouts')).includes('rir'),
    up: async query => {
      await query('alter workouts add rir int optional')
      return { added: 'workouts.rir' }
    }
  }
]

/**
 * Run every migration that hasn't run yet, in order.
 * @param {function(string): Promise<Array>} query - json-fs-query's query, configured for the database
 * @param {function(*): string} quote - json-fs-query's quote
 * @returns {Promise<Array<{name: string, result: Object}>>} the migrations that ran, with what each reported
 */
export const migrate = async (query, quote) => {
  const ran = []
  for (const migration of migrations) {
    if (await migration.applied(query)) continue
    ran.push({ name: migration.name, result: await migration.up(query, quote) })
  }
  return ran
}
