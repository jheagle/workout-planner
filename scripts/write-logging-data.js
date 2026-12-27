/**
 * Write what everyone's app has in common, from database/: the exercises, the muscles, the equipment, and which muscles
 * and equipment each exercise uses. The app reads it without a server, and keeps it on the phone for when there's no signal (WP-69).
 * Nobody's workouts are in it: those are only on the user's phone (WP-47).
 *
 *   npm run data:logging [-- <file>]      default: web/public/data/shared.json
 *
 * The file isn't committed: run this again after an exercise, a muscle or equipment changes.
 */
import fs from 'fs'
import path from 'path'
import { query } from '../assets/js/data/index.js'
import { joshuaProfile } from '../assets/js/plan/gymProfile.js'

/** The app names muscles the way gyms and their machines do: 'Chest' and not 'Pectorals'. The others keep their name. */
const EVERYDAY_NAMES = {
  abs: 'Abs', chest: 'Chest', delts: 'Shoulders', delt_front: 'Front shoulder', delt_side: 'Side shoulder', delt_rear: 'Rear shoulder',
  erector_spinae: 'Lower back', lats: 'Lats', quads: 'Quads', traps: 'Traps'
}

const file = process.argv[2] || 'web/public/data/shared.json'
const [[exercises], [muscles], [exerciseMuscle], [equipment], [exerciseEquipment]] = await Promise.all(
  ['exercises', 'muscles', 'exercise_muscle', 'equipment', 'exercise_equipment'].map(record => query(`read ${record}`))
)
const byName = (a, b) => a.name.localeCompare(b.name, 'en')
const data = {
  exercises: exercises.map(({ _id, name }) => ({ _id, name })).toSorted(byName),
  muscles: muscles.map(({ _id, key, name, parent_id }) => ({ _id, key, name: EVERYDAY_NAMES[key] ?? name, parent_id })),
  exerciseMuscle,
  equipment: equipment.map(({ _id, key, name }) => ({ _id, key, name: name[0].toUpperCase() + name.slice(1) })).toSorted(byName),
  exerciseEquipment: exerciseEquipment.map(({ exercise_id, equipment_id }) => ({ exercise_id, equipment_id })),
  // Only which exercises are done with the body's weight, and which with help. That's the same for everyone
  loadKinds: Object.fromEntries([
    ...Object.keys({ ...joshuaProfile.repMaxes, ...joshuaProfile.addedWeight }).map(id => [id, 'body']),
    ...Object.keys(joshuaProfile.assistedVersions).map(id => [id, 'assisted'])
  ])
}
fs.mkdirSync(path.dirname(file), { recursive: true })
fs.writeFileSync(file, JSON.stringify(data))
console.log(`${file}: ${exercises.length} exercises, ${muscles.length} muscles, ${Math.ceil(fs.statSync(file).size / 1024)} KB`)
