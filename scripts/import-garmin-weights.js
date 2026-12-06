/**
 * Import bodyweight from a Garmin Connect export into body_weights (WP-9): only the weight and its day, one entry a
 * day, and only days that have none yet, so it can run again on a newer export. Repacks the database after.
 *
 *   node scripts/import-garmin-weights.js ~/garmin-export/DI_CONNECT/DI-Connect-Wellness/<id>_userBioMetrics.json [--database database/] [--dry-run]
 *
 * The export itself never goes in the repo (it has GPS tracks and other health data).
 */
import fs from 'fs'
import { configure, packDatabase, query, quote } from 'json-fs-query'
import { migrate } from '../assets/js/data/migrations.js'
import { readGarminWeights } from '../assets/js/data/garminWeights.js'

const args = process.argv.slice(2)
const option = name => {
  const index = args.indexOf(name)
  return index === -1 ? null : args[index + 1]
}
const dryRun = args.includes('--dry-run')
const file = args.find((arg, index) => !arg.startsWith('--') && args[index - 1] !== '--database')
if (!file) {
  console.error('Usage: node scripts/import-garmin-weights.js <userBioMetrics.json> [--database database/] [--dry-run]')
  process.exit(1)
}

configure({ databasePath: option('--database') || 'database/' })

const run = async () => {
  await migrate(query, quote)
  const weighIns = readGarminWeights(JSON.parse(fs.readFileSync(file, 'utf8')))
  const [stored] = await query('read body_weights')
  const known = new Set(stored.map(row => row.date))
  const added = weighIns.filter(row => !known.has(row.date))
  if (added.length && !dryRun) {
    const values = added.map(row => `(${Object.entries(row).map(([field, value]) => `${field} = ${quote(value)}`).join(', ')})`)
    await query(`insert body_weights values ${values.join(', ')}`)
    await packDatabase()
  }
  const range = added.length ? `, ${added[0].date} to ${added[added.length - 1].date}` : ''
  console.log(`${dryRun ? 'Would add' : 'Added'} ${added.length} of ${weighIns.length} days${range} (${weighIns.length - added.length} already there).`)
}

run().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
