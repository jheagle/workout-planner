/**
 * Write the logging screen's data from database/: every exercise with its last session, as one small JSON file. The
 * page reads it without a server, and keeps it on the phone for when there's no signal (WP-69).
 *
 *   npm run data:logging [-- <file>]      default: web/public/data/logging.json
 *
 * The file isn't committed: run this again after workouts are added.
 */
import fs from 'fs'
import path from 'path'
import { query } from '../assets/js/data/index.js'
import { loggingExercises } from '#core/logging/loggingExercises.ts'

const file = process.argv[2] || 'web/public/data/logging.json'
const [[exercises], [workouts]] = await Promise.all([query('read exercises'), query('read workouts')])
const data = loggingExercises(exercises, workouts)
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, JSON.stringify(data))
const done = data.filter(exercise => exercise.lastSession).length
console.log(`${file}: ${data.length} exercises, ${done} with a last session, ${Math.ceil(fs.statSync(file).size / 1024)} KB`)
