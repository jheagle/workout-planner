/**
 * Write the progress charts' data from database/: the weigh-ins, each lift's best estimated max a day (WP-13)
 * the days with training, and each muscle's sets a week (WP-82).
 * The page reads it without a server, and keeps it on the phone, as it does with the logging screen's file.
 *
 *   npm run data:progress [-- <file>]      default: web/public/data/progress.json
 *
 * The file isn't committed. `npm run data:logging` runs this too.
 */
import fs from 'fs'
import path from 'path'
import { query } from '../assets/js/data/index.js'
import { joshuaProfile } from '../assets/js/plan/gymProfile.js'
import { progressData } from '#core/progress/progressData.ts'

const file = process.argv[2] || 'web/public/data/progress.json'
const [[exercises], [workouts], [bodyWeights], [activities], [muscles], [exerciseMuscle]] = await Promise.all([
  query('read exercises'), query('read workouts'), query('read body_weights'), query('read activities'),
  query('read muscles'), query('read exercise_muscle')
])
const loadKinds = new Map([
  ...Object.keys({ ...joshuaProfile.repMaxes, ...joshuaProfile.addedWeight }).map(id => [id, 'body']),
  ...Object.keys(joshuaProfile.assistedVersions).map(id => [id, 'assisted'])
])
const machineChanges = new Map(Object.entries(joshuaProfile.machineChanges))
const data = progressData({ exercises, workouts, bodyWeights, activities, muscles, exerciseMuscle, loadKinds, machineChanges })
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, JSON.stringify(data))
console.log(`${file}: ${data.lifts.length} lifts, ${data.bodyWeight.length} weigh-ins, ${Math.ceil(fs.statSync(file).size / 1024)} KB`)
