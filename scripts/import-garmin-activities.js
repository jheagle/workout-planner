/**
 * Import the runs, swims, rides and other activities from a Garmin Connect export into activities (WP-81), then
 * repack the database. Only ones that aren't stored yet, so it can run again on a newer export.
 *
 *   node scripts/import-garmin-activities.js [--garmin ~/garmin-export] [--database database/] [--dry-run]
 *
 * The export itself never goes in the repo (it has GPS tracks and other health data). Places, names, start times and
 * Garmin's ids are left out too: the database is public.
 */
import { glob, readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { configure, packDatabase, query, quote } from 'json-fs-query'
import { newActivities } from '#core/activities/newActivities.ts'
import { readGarminActivities } from '#core/activities/readGarminActivities.ts'
import { migrate } from '../assets/js/data/migrations.js'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
const dryRun = args.includes('--dry-run')
configure({ databasePath: option('database', 'database/') })

const main = async () => {
  const exported = []
  const files = join(option('garmin', join(homedir(), 'garmin-export')), 'DI_CONNECT/DI-Connect-Fitness/*summarizedActivities.json')
  for await (const file of glob(files)) {
    exported.push(...JSON.parse(await readFile(file, 'utf8'))[0].summarizedActivitiesExport)
  }
  if (!exported.length) throw new Error(`No activities found in ${files}`)
  const read = readGarminActivities(exported)
  // A dry run changes nothing, so the record may not be there yet
  if (!dryRun) await migrate(query, quote)
  const [records] = await query('show records')
  const [stored] = records.includes('activities') ? await query('read activities') : [[]]
  const added = newActivities(read, stored)
  if (added.length && !dryRun) {
    const values = added.map(row => `(${Object.entries(row).map(([field, value]) => `${field} = ${typeof value === 'number' ? value : quote(value)}`).join(', ')})`)
    await query(`insert activities values ${values.join(', ')}`)
    await packDatabase()
  }
  const counts = Object.entries(Object.groupBy(added, ({ type }) => type)).map(([type, rows]) => `${type} ${rows.length}`)
  console.log(`${dryRun ? 'Would add' : 'Added'} ${added.length} of ${read.length} activities (${exported.length} in the export)`)
  if (added.length) console.log(`${added[0].date} to ${added.at(-1).date}: ${counts.join(', ')}`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
