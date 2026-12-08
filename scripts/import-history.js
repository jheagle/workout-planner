/**
 * Import a reviewed history file (from scripts/history-review.js) into the database, then pack it (WP-11).
 *
 *   node scripts/import-history.js [--review .history-review/strava.json] [--source strava] [--database database/]
 *
 * Creates the new exercises the review uses (scripts/data/history-new-exercises.json: name and description; their
 * muscles are mapped later), then one workouts row per set group, with its source. Dates that already have workouts
 * are skipped, so running it twice adds nothing.
 */
import { readFile } from 'node:fs/promises'
import { configure, packDatabase, query, quote } from 'json-fs-query'
import { importHistory } from '../assets/js/data/historyImport.js'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
configure({ databasePath: option('database', 'database/') })

const main = async () => {
  const review = JSON.parse(await readFile(option('review', '.history-review/strava.json'), 'utf8'))
  const newExercises = JSON.parse(await readFile('scripts/data/history-new-exercises.json', 'utf8'))
  const result = await importHistory(query, quote, review, newExercises, { source: option('source', 'strava') })
  await packDatabase()
  console.log(`Created ${result.created.length} exercises: ${result.created.join(', ') || 'none'}`)
  console.log(`Inserted ${result.inserted} workout rows`)
  if (result.skippedDates.length) console.log(`Skipped dates that already have workouts: ${result.skippedDates.join(', ')}`)
  if (result.unmapped.length) console.log(`Not imported (no exercise): ${result.unmapped.map(each => `${each.date} ${each.name}`).join('; ')}`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
