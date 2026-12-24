/**
 * Import the entries copied off the phone (the logging screen's copy button) into the database, then pack it (WP-72).
 *
 *   node scripts/import-entries.js <file, or - to paste it> [--database database/] [--dry-run]
 *
 * Try --dry-run first: it lists what would be added and changes nothing. Entries already stored are skipped, so
 * running it twice adds nothing.
 */
import fs from 'node:fs'
import { configure, packDatabase, query, quote } from 'json-fs-query'
import { textToEntries } from '#core/logging/textToEntries.ts'
import { importEntries } from '../assets/js/data/entryImport.js'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const at = args.indexOf('--database')
const databasePath = at === -1 ? 'database/' : args[at + 1]
const [file] = args.filter((arg, index) => !arg.startsWith('--') && (at === -1 || index !== at + 1))

const line = ({ date, name, sets, reps, seconds, weight, unit }) =>
  `  ${date} ${name}: ${[sets, reps ?? (seconds === undefined ? undefined : `${seconds} s`)].filter(part => part !== undefined).join(' x ')}${weight ? ` at ${weight} ${unit}` : ''}`

const main = async () => {
  if (!file) throw new Error('Usage: node scripts/import-entries.js <file, or - to paste it> [--database database/] [--dry-run]')
  const { entries, exercises } = textToEntries(fs.readFileSync(file === '-' ? 0 : file, 'utf8'))
  configure({ databasePath })
  const { added, skipped, changed, newExercises } = await importEntries(query, quote, entries, { exercises, dryRun })
  if ((added.length || newExercises.length) && !dryRun) await packDatabase()
  console.log([`${dryRun ? 'Dry run: would add' : 'Added'} ${added.length} entries (${skipped} already stored, skipped).`, ...added.map(line)].join('\n'))
  if (newExercises.length) console.log(`${dryRun ? 'Would add' : 'Added'} to the exercises: ${newExercises.map(({ name }) => name).join(', ')}.\nThey go in everyone's list with the next publish, and work no muscles until exercise_muscle has them.`)
  if (changed.length) console.log(['\nChanged on the phone after they were imported. The stored ones were kept; fix these by hand:', ...changed.map(line)].join('\n'))
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
