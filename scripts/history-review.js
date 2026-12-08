/**
 * Build a review file of past workouts from the Strava export's typed descriptions (WP-11), for the time before the
 * sheet-based history starts. Nothing is written to the database: the review file is read, corrected and then
 * imported (scripts/import-history.js).
 *
 * Each description is read by the strict parser (workoutText.js); the lines it can't read go to a model
 * (workoutTextModel.js, Haiku: a few cents in all) and are checked by code. Names are matched to the database's
 * exercises by nameKey, then by scripts/data/history-names.json (a reviewed map: a typed name's key to an exercise
 * name, or "skip").
 *
 *   node --env-file-if-exists=$HOME/.config/anthropic/env scripts/history-review.js
 *     [--strava ~/strava-export/activities.csv] [--before 2025-07-07] [--no-model] [--rematch] [--reuse <review.json>]
 *     [--out .history-review/]
 *
 * The export stays outside the repo (it holds GPS tracks, messages and private notes); the review files go to
 * .history-review/ (git-ignored): only dates, exercises and sets are ever imported.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { configure, query } from 'json-fs-query'
import { parseCsvRecords } from '../assets/js/data/csv.js'
import { captionRows } from '../assets/js/data/instagramCaptions.js'
import { contextLines, nameKey, parseWorkoutText } from '../assets/js/data/workoutText.js'
import { checkReaderLines, claudeReader } from '../assets/js/data/workoutTextModel.js'

const args = process.argv.slice(2)
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? fallback : args[index + 1]
}
const TIME_ZONE = 'America/Toronto'
const STRENGTH = ['Weight Training', 'Workout']

configure({ databasePath: option('database', 'database/') })

/**
 * Strava's export dates are UTC ("Feb 27, 2026, 9:29:14 PM"); the workout's day is the local one.
 * @param {string} text
 * @returns {string} 'YYYY-MM-DD'
 */
const localDay = text => new Date(`${text} UTC`).toLocaleDateString('en-CA', { timeZone: TIME_ZONE })

const main = async () => {
  const before = option('before', '2025-07-07')
  const out = option('out', '.history-review/')
  // The review's file name: the source it reads (--source instagram with --rematch)
  const base = option('instagram') ? 'instagram' : option('source', 'strava')
  const reader = args.includes('--no-model') || args.includes('--rematch') ? null : claudeReader()
  const [[exercises]] = await Promise.all([query('read exercises')])
  const byKey = new Map(exercises.map(exercise => [nameKey(exercise.name), exercise]))
  const byName = new Map(exercises.map(exercise => [exercise.name, exercise]))
  const nameMap = JSON.parse(await readFile('scripts/data/history-names.json', 'utf8'))
  // Exercises the import adds (scripts/data/history-new-exercises.json): matched by name now, created on import
  for (const { name } of JSON.parse(await readFile('scripts/data/history-new-exercises.json', 'utf8'))) {
    if (byName.has(name)) continue
    byName.set(name, { _id: null, name, isNew: true })
    if (!byKey.has(nameKey(name))) byKey.set(nameKey(name), byName.get(name))
  }
  const match = name => {
    const key = nameKey(name)
    if (nameMap[key] === 'skip') return { skip: true }
    const exercise = nameMap[key] ? byName.get(nameMap[key]) : byKey.get(key)
    if (exercise && exercise.isNew) return { exerciseId: null, exercise: exercise.name, isNew: true }
    return exercise ? { exerciseId: String(exercise._id), exercise: exercise.name } : { exerciseId: null }
  }

  const sessions = []
  const usage = { input_tokens: 0, output_tokens: 0 }
  // --rematch: only match names again on the last review (no model call), after editing history-names.json
  // --instagram <captions.json>: captions instead of Strava, only for days with no workouts yet
  const instagram = option('instagram')
  const [workouts] = instagram ? await query('read workouts') : [[]]
  const logged = new Set(workouts.map(row => row.date))
  const rows = args.includes('--rematch')
    ? []
    : instagram
      ? captionRows(JSON.parse(await readFile(instagram, 'utf8'))).filter(row => !logged.has(row.date))
      : parseCsvRecords(await readFile(option('strava', join(homedir(), 'strava-export/activities.csv')), 'utf8'))
  if (args.includes('--rematch')) {
    const last = JSON.parse(await readFile(join(out, `${base}.json`), 'utf8'))
    Object.assign(usage, last.usage)
    last.sessions.forEach(session => sessions.push({
      ...session,
      lines: session.lines.map(({ line, name, groups, source }) => ({ line, name, groups, source, ...match(name) }))
    }))
  }
  // --reuse <file>: the model's reads from an earlier review, kept for every log whose lines to read are the same
  const reused = new Map()
  if (option('reuse')) {
    for (const session of JSON.parse(await readFile(option('reuse'), 'utf8')).sessions) {
      const read = session.lines.filter(line => line.source === 'model').map(({ line, name, groups }) => ({ line, name, groups }))
      const asked = session.asked ?? [...read.map(each => each.line), ...session.flagged.map(each => each.line)].sort((a, b) => a - b).join(',')
      reused.set(session.activityId, { asked, read, flagged: session.flagged })
    }
  }
  for (const row of rows) {
    if (!STRENGTH.includes(row['Activity Type'])) continue
    const date = row.date || localDay(row['Activity Date'])
    if (date >= before) continue
    const text = row['Activity Description']
    const parsed = parseWorkoutText(text)
    // A weight outside the exercise lines (a weighted vest) applies to them, and a line like "12 Barbell curls, 45lbs"
    // is an exercise in another shape: either way the model reads the whole log
    const context = contextLines(text)
    if (!parsed.exercises.length && !parsed.unread.length && !context.length) continue
    if (context.length) {
      parsed.unread = [...parsed.exercises.map(each => ({ line: each.line, text: text.split(/\r?\n/)[each.line].trim() })), ...parsed.unread, ...context]
        .sort((first, second) => first.line - second.line)
      parsed.exercises = []
    }
    let read = []
    let flagged = parsed.unread.map(each => ({ ...each, reasons: ['not read (--no-model)'], proposed: null }))
    const asked = parsed.unread.map(each => each.line).join(',')
    const earlier = reused.get(row['Activity ID'])
    if (earlier && earlier.asked === asked) {
      ({ read, flagged } = earlier)
    } else if (reader && parsed.unread.length) {
      const reply = await reader.read(text, parsed.unread)
      usage.input_tokens += reply.usage.input_tokens || 0
      usage.output_tokens += reply.usage.output_tokens || 0;
      ({ read, flagged } = checkReaderLines(reply.lines, parsed.unread, context))
      // A context line the model left out was only context (the vest): nothing to flag
      const contextLine = new Set(context.map(each => each.line))
      flagged = flagged.filter(each => !(contextLine.has(each.line) && each.reasons.join() === 'the model skipped it'))
    }
    const lines = [
      ...parsed.exercises.map(each => ({ ...each, source: 'parser' })),
      ...read.map(each => ({ ...each, source: 'model' }))
    ].sort((first, second) => first.line - second.line)
      .map(each => ({ ...each, ...match(each.name) }))
    sessions.push({ date, activityId: row['Activity ID'], title: row['Activity Name'], asked, lines, flagged })
  }
  sessions.sort((first, second) => first.date.localeCompare(second.date))

  // Joshua's readings of flagged lines (scripts/data/history-fixes.json): each replaces its flagged line
  const { fixes } = JSON.parse(await readFile('scripts/data/history-fixes.json', 'utf8'))
  for (const session of sessions) {
    for (const [line, fix] of Object.entries(fixes[session.activityId] || {}).map(([line, fix]) => [Number(line), fix])) {
      session.flagged = session.flagged.filter(each => each.line !== line)
      session.lines = session.lines.filter(each => each.line !== line)
      for (const each of [fix].flat().filter(entry => entry.groups.length)) {
        session.lines.push({ line, name: each.name, groups: each.groups, source: 'joshua', ...match(each.name) })
      }
    }
    session.lines.sort((first, second) => first.line - second.line)
  }

  // Names with no exercise yet, most used first, with the closest exercise names by shared words
  const unmatched = new Map()
  sessions.forEach(session => session.lines.filter(line => !line.skip && !line.exerciseId && !line.isNew).forEach(line => {
    const key = nameKey(line.name)
    unmatched.set(key, { name: line.name, count: (unmatched.get(key)?.count || 0) + 1 })
  }))
  const closest = key => {
    const words = new Set(key.split(' '))
    return exercises
      .map(exercise => ({ name: exercise.name, shared: nameKey(exercise.name).split(' ').filter(word => words.has(word)).length }))
      .filter(each => each.shared)
      .sort((first, second) => second.shared - first.shared)
      .slice(0, 3)
      .map(each => each.name)
  }
  const names = [...unmatched].sort((first, second) => second[1].count - first[1].count)
    .map(([key, { name, count }]) => ({ key, name, count, closest: closest(key) }))

  await mkdir(out, { recursive: true })
  await writeFile(join(out, `${base}.json`), `${JSON.stringify({ before, usage, sessions, unmatched: names }, null, 2)}\n`)
  await writeFile(join(out, `${base}.md`), report({ before, sessions, names, usage }))
  const lines = sessions.flatMap(session => session.lines)
  console.log(`${sessions.length} sessions before ${before}: ${lines.length} exercises read ` +
    `(${lines.filter(line => line.source === 'model').length} by the model), ` +
    `${sessions.reduce((sum, session) => sum + session.flagged.length, 0)} lines flagged, ` +
    `${lines.filter(line => line.exerciseId).length} matched to an exercise, ${lines.filter(line => line.isNew).length} to new exercises, ${names.length} names to map`)
  if (reader) console.log(`Model ${reader.name}: ${usage.input_tokens} tokens in, ${usage.output_tokens} out`)
  console.log(`Review: ${join(out, `${base}.md`)}`)
}

const groupText = group => [
  group.weight !== null ? `${group.weight} ${group.unit}` : null,
  group.seconds !== null ? `${group.sets}x ${group.seconds}s` : `${group.sets}x${group.reps}`,
  group.note || null
].filter(Boolean).join(', ')

const report = ({ before, sessions, names, usage }) => [
  `# Strava workouts before ${before}: review`,
  '',
  'Each line: the exercise as typed, what it matched (or NEW), the sets read, and where they came from. Flagged lines',
  'were not read with confidence and are left out of the import until fixed.',
  '',
  '## Names to map',
  '',
  'Add each to scripts/data/history-names.json as `"<key>": "<exercise name>"`, or `"skip"`.',
  '',
  ...names.map(each => `- \`${each.key}\` (${each.count}x, typed "${each.name}"): closest ${each.closest.join(' / ') || 'none'}`),
  '',
  '## Sessions',
  '',
  ...sessions.flatMap(session => [
    `### ${session.date}: ${session.title}`,
    '',
    ...session.lines.map(line => `- ${line.name} -> ${line.skip ? 'skip' : line.exercise ? `${line.exercise}${line.isNew ? ' (new)' : ''}` : 'UNMAPPED'}: ${line.groups.map(groupText).join('; ')}${line.source === 'parser' ? '' : ` (${line.source})`}`),
    ...session.flagged.map(line => `- FLAGGED: "${line.text}": ${line.reasons.join('; ')}`),
    ''
  ]),
  `Model tokens: ${usage.input_tokens} in, ${usage.output_tokens} out.`,
  ''
].join('\n')

main().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
