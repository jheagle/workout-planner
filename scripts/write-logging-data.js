/**
 * Write what everyone's app has in common, from database/: the exercises, the muscles, and which muscles each exercise
 * works. The app reads it without a server, and keeps it on the phone for when there's no signal (WP-69).
 * Nobody's workouts are in it: those are only on the user's phone (WP-47).
 *
 *   npm run data:logging [-- <file>]      default: web/public/data/shared.json
 *
 * The file isn't committed: run this again after an exercise or muscle changes.
 */
import fs from 'fs'
import path from 'path'
import { query } from '../assets/js/data/index.js'
import { joshuaProfile } from '../assets/js/plan/gymProfile.js'

const file = process.argv[2] || 'web/public/data/shared.json'
const [[exercises], [muscles], [exerciseMuscle]] = await Promise.all([query('read exercises'), query('read muscles'), query('read exercise_muscle')])
const data = {
  exercises: exercises.map(({ _id, name }) => ({ _id, name })).toSorted((a, b) => a.name.localeCompare(b.name, 'en')),
  muscles: muscles.map(({ _id, key, name, parent_id }) => ({ _id, key, name, parent_id })),
  exerciseMuscle,
  // Only which exercises are done with the body's weight, and which with help. That's the same for everyone
  loadKinds: Object.fromEntries([
    ...Object.keys({ ...joshuaProfile.repMaxes, ...joshuaProfile.addedWeight }).map(id => [id, 'body']),
    ...Object.keys(joshuaProfile.assistedVersions).map(id => [id, 'assisted'])
  ])
}
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, JSON.stringify(data))
console.log(`${file}: ${exercises.length} exercises, ${muscles.length} muscles, ${Math.ceil(fs.statSync(file).size / 1024)} KB`)
