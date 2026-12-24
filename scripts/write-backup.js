/**
 * Write the whole history in database/ as a backup file, to put on the phone with "Put back a backup" in the app.
 *
 *   npm run data:backup [-- <file>]      default: workouts-history-backup.json
 *
 * Every record keeps its _id, so putting it back twice, or a newer file later, only adds what's missing.
 */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { query } from '../assets/js/data/index.js'
import { joshuaProfile } from '../assets/js/plan/gymProfile.js'
import { makeBackup } from '#core/backup/makeBackup.ts'
import { readBackup } from '#core/backup/readBackup.ts'

/** The user's own tables. The rest (exercises, muscles, equipment) come with the app. */
const USER_TABLES = ['workouts', 'body_weights', 'activities', 'plans', 'planned_workouts']

/** The same id each time for the same text, for records that have none in database/. */
const stableId = text => {
  const hex = createHash('sha256').update(text).digest('hex')
  return [hex.slice(0, 8), hex.slice(8, 12), `8${hex.slice(13, 16)}`, `8${hex.slice(17, 20)}`, hex.slice(20, 32)].join('-')
}

const file = process.argv[2] || 'workouts-history-backup.json'
const tables = Object.fromEntries(await Promise.all(USER_TABLES.map(async table => [table, (await query(`read ${table}`))[0]])))
// The days a lift moved to another machine: the charts start a new line there
tables.machine_changes = Object.entries(joshuaProfile.machineChanges).flatMap(([exercise_id, dates]) =>
  dates.map(date => ({ _id: stableId(`machine_changes ${exercise_id} ${date}`), exercise_id, date })))
const text = makeBackup(tables, new Date())
// Checked the way the app does, so a bad record shows here and not on the phone
readBackup(text)
fs.writeFileSync(file, text)
console.log(`${file}: ${Object.entries(tables).map(([table, rows]) => `${rows.length} ${table}`).join(', ')}, ${Math.ceil(text.length / 1024)} KB`)
