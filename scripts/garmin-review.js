/**
 * Review Garmin's strength summaries for days no typed log covers (WP-11), before importing them.
 *
 *   node scripts/garmin-review.js [--garmin ~/garmin-export] [--before 2025-07-07]
 *     [--skip-review .history-review/instagram.json] [--out .history-review/] [--database database/]
 *
 * Days that already have workouts, or that another review covers (--skip-review, repeatable), are left out.
 * Garmin's names go through scripts/data/garmin-names.json and weights typed in the wrong unit through
 * scripts/data/garmin-fixes.json. Writes garmin.json (for scripts/import-history.js --review ... --source garmin)
 * and garmin.md.
 */
import { glob, mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { configure, query } from 'json-fs-query'
import { garminSessions } from '../assets/js/data/garminSummaries.js'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
const options = name => args.flatMap((arg, index) => arg === `--${name}` ? [args[index + 1]] : [])
configure({ databasePath: option('database', 'database/') })

const day = time => new Date(time).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' })

const groupText = group => [group.weight === null ? '' : `${group.weight} ${group.unit}`, `${group.sets}x${group.reps}`].filter(Boolean).join(' ')

const main = async () => {
  const before = option('before', '2025-07-07')
  const out = option('out', '.history-review/')
  const activities = []
  for await (const file of glob(join(option('garmin', join(homedir(), 'garmin-export')), 'DI_CONNECT/DI-Connect-Fitness/*summarizedActivities.json'))) {
    activities.push(...JSON.parse(await readFile(file, 'utf8'))[0].summarizedActivitiesExport)
  }
  const [[exercises], [workouts]] = await Promise.all([query('read exercises'), query('read workouts')])
  const skipDates = new Set(workouts.map(row => row.date))
  for (const review of options('skip-review')) JSON.parse(await readFile(review, 'utf8')).sessions.forEach(session => skipDates.add(session.date))
  const byName = new Map(exercises.map(exercise => [exercise.name, String(exercise._id)]))
  const newNames = new Set(JSON.parse(await readFile('scripts/data/history-new-exercises.json', 'utf8')).map(each => each.name))
  const match = name => byName.has(name)
    ? { exerciseId: byName.get(name), exercise: name }
    : { exerciseId: null, exercise: newNames.has(name) ? name : null, isNew: newNames.has(name) }
  const { sessions, unmapped } = garminSessions(activities, {
    day,
    before,
    skipDates,
    names: JSON.parse(await readFile('scripts/data/garmin-names.json', 'utf8')),
    fixes: JSON.parse(await readFile('scripts/data/garmin-fixes.json', 'utf8')).fixes,
    match
  })
  await mkdir(out, { recursive: true })
  await writeFile(join(out, 'garmin.json'), `${JSON.stringify({ before, sessions, unmapped }, null, 2)}\n`)
  await writeFile(join(out, 'garmin.md'), [
    `# Garmin-only strength days before ${before}`,
    '',
    unmapped.length ? `Names to map in scripts/data/garmin-names.json: ${unmapped.join(', ')}\n` : '',
    ...sessions.flatMap(session => [
      `### ${session.date}`,
      '',
      ...session.lines.map(line => `- ${line.name} -> ${line.exercise || 'UNMAPPED'}${line.isNew ? ' (new)' : ''}: ${line.groups.map(groupText).join(', ')}`),
      ''
    ])
  ].join('\n'))
  const lines = sessions.flatMap(session => session.lines)
  console.log(`${sessions.length} Garmin-only days: ${lines.length} exercises, ${lines.filter(line => !line.exercise).length} without an exercise; names to map: ${unmapped.join(', ') || 'none'}`)
  console.log(`Review: ${join(out, 'garmin.md')}`)
}

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
