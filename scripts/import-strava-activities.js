/**
 * Import the runs, rides, walks, swims and rows from a Strava export into activities (WP-81), for the time before the
 * first Garmin activity: from then on Strava has the same ones. Only ones that aren't stored yet.
 *
 *   node scripts/import-strava-activities.js [--strava ~/strava-export] [--before 2024-08-30]
 *     [--timezone America/Toronto] [--database database/] [--dry-run]
 *
 * The export itself never goes in the repo (it has GPS tracks and messages). Names, descriptions, start times and
 * Strava's ids are left out too: the database is public, and an id leads to the activity's page.
 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { configure, query } from 'json-fs-query'
import { readStravaActivities } from '#core/activities/readStravaActivities.ts'
import { addActivities } from '../assets/js/data/addActivities.js'
import { parseCsv } from '../assets/js/data/csv.js'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
configure({ databasePath: option('database', 'database/') })

const firstGarminDay = async () => {
  const [[first]] = await query("read activities where source = 'garmin' sort date limit 1")
  if (!first) throw new Error('No Garmin activities stored yet: import those first, or give --before <date>')
  return first.date
}

const main = async () => {
  const [columns, ...lines] = parseCsv(await readFile(join(option('strava', join(homedir(), 'strava-export')), 'activities.csv'), 'utf8'))
  // Strava has some columns twice: fromEntries keeps the last, whose distance is in meters
  const exported = lines.map(line => Object.fromEntries(columns.map((column, index) => [column, line[index]])))
  const before = option('before') ?? await firstGarminDay()
  console.log(`${exported.length} activities in the export, taking those before ${before}`)
  const read = readStravaActivities(exported, before, option('timezone', 'America/Toronto'))
  console.log(await addActivities(read, { dryRun: args.includes('--dry-run') }))
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
