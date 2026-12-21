/**
 * What a plan is built from, gathered by code (never by the model): the exercises this gym's equipment allows, each
 * with the muscles it works, its last session and an estimated one-rep max, plus the goal, the gym profile and the
 * muscles that need attention now, and the schedule of weeks (planSchedule.js). The checks use all of it; the model
 * only gets the fields in planRequest. LJS-2, 2026-11-26.
 * @module planContext
 */

import { convertWeight } from '#core/units/convertWeight.ts'
import { workoutWeight } from '#core/units/workoutWeight.ts'
import { localDate } from '#core/dates/localDate.ts'
import { musclePriority } from '../data/musclePriority.js'
import { isAssisted, loadFor, roundToEquipment } from './gymProfile.js'
import { buildSchedule } from './planSchedule.js'

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000
const HISTORY_DAYS = 90 // the estimated max comes from the last 90 days of a lift
/** The reps an assisted exercise's starting counterweight is worked out for: hard sets of about 8. */
export const ASSISTED_START_REPS = 8

/**
 * A one-rep max estimated from a set (Epley): weight x (1 + reps / 30); one rep is the weight itself.
 * @param {number} amount
 * @param {number} reps
 * @returns {number}
 */
export const estimateMax = (amount, reps) => reps <= 1 ? amount : amount * (1 + reps / 30)

const round1 = amount => Math.round(amount * 10) / 10

/**
 * Every row a plan's context needs, read whole (joined in code, as reads.js does).
 * @param {Function} query - json-fs-query's
 * @returns {Promise<PlanRows>}
 */
export const readPlanRows = async query => {
  const [[muscles], [equipment], [exercises], [exerciseMuscle], [exerciseEquipment], [workouts]] = await Promise.all([
    query('read muscles'),
    query('read equipment'),
    query('read exercises'),
    query('read exercise_muscle'),
    query('read exercise_equipment'),
    query('read workouts')
  ])
  // body_weights comes with a migration (WP-9): a database from before it has none yet
  const [bodyWeights] = await query('read body_weights').catch(() => [[]])
  return { muscles, equipment, exercises, exerciseMuscle, exerciseEquipment, workouts, bodyWeights }
}

/**
 * The person's bodyweight on a day: the last entry on or before it, in the profile's unit, with its date. Without
 * entries, the profile's own bodyweight (no date), or null. WP-9, 2026-12-06.
 * @param {Object[]} [bodyWeights] - body_weights rows: date, weight (as entered), unit
 * @param {GymProfile} profile
 * @param {string} todayText - 'YYYY-MM-DD'
 * @returns {({amount: number, unit: string, date: (string|null)}|null)}
 */
export const currentBodyweight = (bodyWeights, profile, todayText) =>
  bodyweightOn(sortBodyWeights(bodyWeights), profile, todayText)

// body_weights rows with a weight, oldest first
const sortBodyWeights = bodyWeights => (bodyWeights || [])
  .filter(row => Number.isFinite(Number(row.weight)))
  .sort((first, second) => first.date.localeCompare(second.date))

const bodyweightOn = (sorted, profile, date) => {
  const last = sorted.findLast(row => row.date <= date)
  if (last) return { amount: round1(convertWeight(Number(last.weight), last.unit, profile.unit)), unit: profile.unit, date: last.date }
  return profile.bodyweight ? { ...profile.bodyweight, date: null } : null
}

/**
 * Where an assisted exercise starts: the counterweight for about ASSISTED_START_REPS hard reps, from the person's
 * bodyweight and their rep max on the exercise it helps with. A max of R reps at bodyweight is a one-rep max of
 * about BW x (1 + R / 30) (Epley); r reps need BW x (1 + R / 30) / (1 + r / 30), and the machine makes up the rest.
 * Rounded to more help, never below its least. Null without a bodyweight or a rep max. WP-9, 2026-12-06.
 * @param {{amount: number, unit: string}} bodyweight
 * @param {number} repMax - on the unassisted exercise
 * @param {Equipment} load - the assisted machine
 * @returns {({reps: number, weight: {amount: number, unit: string}}|null)}
 */
export const assistedStart = (bodyweight, repMax, load) => {
  if (!bodyweight || !repMax || !isAssisted(load)) return null
  const body = convertWeight(bodyweight.amount, bodyweight.unit, load.unit)
  const help = body - estimateMax(body, repMax) / (1 + ASSISTED_START_REPS / 30)
  let weight = roundToEquipment({ amount: Math.max(help, load.min), unit: load.unit }, load)
  const atMax = load.max !== undefined && weight.amount + load.step > load.max
  if (weight.amount < help - 1e-6 && !atMax) weight = { ...weight, amount: weight.amount + load.step }
  return { reps: ASSISTED_START_REPS, weight }
}

/**
 * @typedef {Object} PlanRows
 * @property {Object[]} muscles - each with its readable `key` (WP-60)
 * @property {Object[]} equipment - each with its readable `key` (WP-60)
 * @property {Object[]} exercises
 * @property {Object[]} exerciseMuscle
 * @property {Object[]} exerciseEquipment
 * @property {Object[]} workouts
 * @property {Object[]} [bodyWeights] - body_weights rows (WP-9)
 */

const groupBy = (rows, field) => {
  const groups = new Map()
  rows.forEach(row => {
    const key = String(row[field])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  })
  return groups
}

/**
 * The context for one plan.
 * @param {Object} options
 * @param {Goal} options.goal
 * @param {GymProfile} options.profile
 * @param {PlanRows} options.rows
 * @param {Date} [options.today] - injectable for testing; only its local date counts
 * @returns {PlanContext}
 */
export const buildPlanContext = ({ goal, profile, rows, today = new Date() }) => {
  const todayText = localDate(today)
  const historyStart = localDate(new Date(today.getTime() - HISTORY_DAYS * MILLISECONDS_PER_DAY))
  // The model, the profile and the checks name muscles and equipment by key (chest_upper, barbell), never by id
  const musclesById = new Map(rows.muscles.map(muscle => [muscle._id, muscle]))
  const equipmentKeys = new Map(rows.equipment.map(item => [item._id, item.key]))
  const muscleKey = id => musclesById.get(id)?.key ?? id
  const muscleName = id => {
    const muscle = musclesById.get(id)
    if (!muscle) return id
    const parent = muscle.parent_id ? musclesById.get(muscle.parent_id) : null
    return parent ? `${parent.name}: ${muscle.name}` : muscle.name
  }
  // A muscle's group is its parent (Pectorals for upper chest), or itself when it has none
  const muscleGroup = id => {
    const muscle = musclesById.get(id)
    return muscleKey(muscle && muscle.parent_id ? muscle.parent_id : id)
  }
  const linksByExercise = groupBy(rows.exerciseMuscle, 'exercise_id')
  const equipmentByExercise = groupBy(rows.exerciseEquipment, 'exercise_id')
  const workoutsByExercise = groupBy(rows.workouts.filter(workout => workout.date <= todayText), 'exercise_id')
  const avoid = new Set((profile.avoid || []).map(String))
  const bodyWeights = sortBodyWeights(rows.bodyWeights)
  const bodyweight = bodyweightOn(bodyWeights, profile, todayText)

  const exercises = rows.exercises
    .map(row => {
      const id = String(row._id)
      const equipment = (equipmentByExercise.get(id) || []).map(link => equipmentKeys.get(link.equipment_id) ?? link.equipment_id)
      const workouts = (workoutsByExercise.get(id) || []).sort((first, second) => second.date.localeCompare(first.date))
      const last = workouts[0]
      const lastWeight = last ? workoutWeight(last) : null
      const loaded = loadFor(profile, id, equipment)
      // A one-rep max from a counterweight means nothing: on an assisted machine more weight is easier
      const assisted = Boolean(loaded && isAssisted(loaded.load))
      const added = !loaded && profile.addedWeight && profile.addedWeight[id]
      const recent = workouts.filter(workout => workout.date >= historyStart && workout.reps)
      // Pull-ups and dips lift the whole body: their max is of bodyweight plus anything added (a dip belt), so sets
      // without it count too. Only the ones the profile names (a rep max or added weight): an ab wheel doesn't.
      const wholeBody = !loaded && Boolean(added || (profile.repMaxes && profile.repMaxes[id]))
      const maxes = wholeBody
        ? recent.map(workout => {
          const body = bodyweightOn(bodyWeights, profile, workout.date)
          const weight = workoutWeight(workout)
          return body && estimateMax(body.amount + (weight ? convertWeight(weight.amount, weight.unit, profile.unit) : 0), workout.reps)
        }).filter(Boolean)
        : recent
          .map(workout => ({ weight: workoutWeight(workout), reps: workout.reps }))
          .filter(({ weight }) => weight)
          .map(({ weight, reps }) => estimateMax(convertWeight(weight.amount, weight.unit, profile.unit), reps))
      const helps = profile.assistedVersions && profile.assistedVersions[id]
      const repMax = helps && profile.repMaxes && profile.repMaxes[String(helps)]
      return {
        id,
        name: row.name,
        ...(row.custom ? { custom: true } : {}),
        equipment,
        loadedEquipment: loaded ? loaded.equipmentId : null,
        load: loaded ? loaded.load : null,
        muscles: (linksByExercise.get(id) || [])
          .map(link => {
            return { muscleId: muscleKey(link.muscle_id), groupId: muscleGroup(link.muscle_id), name: muscleName(link.muscle_id), share: link.muscle_rank }
          })
          .sort((first, second) => second.share - first.share),
        last: last
          ? { date: last.date, sets: last.sets ?? null, reps: last.reps ?? null, weight: lastWeight }
          : null,
        estimatedMax: maxes.length && !assisted ? { amount: round1(Math.max(...maxes)), unit: profile.unit } : null,
        ...(added ? { addedEquipment: added.equipment, addedLoad: (({ equipment: _, ...load }) => load)(added) } : {}),
        ...(assisted && helps ? { startingPoint: assistedStart(bodyweight, repMax, loaded.load) } : {})
      }
    })
    // Only what this gym can do: every piece of equipment the exercise needs is there, and it isn't a no-go
    .filter(exercise => !avoid.has(exercise.id) && exercise.equipment.every(equipmentId => profile.equipment[equipmentId]))
    .sort((first, second) => first.name.localeCompare(second.name))

  const goalExercise = exercises.find(exercise => exercise.id === String(goal.exerciseId)) ?? null
  // A goal on a belt (dips + 45 lbs) is bodyweight plus the belt, like its estimated max
  const goalBody = goalExercise && goalExercise.addedLoad && bodyweight ? bodyweight.amount : 0

  const linksForPriority = new Map([...linksByExercise].map(([id, links]) => [id, links.map(link => ({ _id: String(link.muscle_id), rank: link.muscle_rank }))]))
  const priority = musclePriority(
    rows.muscles,
    rows.workouts.map(workout => ({ ...workout, muscles: linksForPriority.get(String(workout.exercise_id)) || [] })),
    today
  )

  return {
    today: todayText,
    goal: {
      ...goal,
      exerciseId: String(goal.exerciseId),
      name: goalExercise ? goalExercise.name : null,
      estimatedMax: goalExercise ? goalExercise.estimatedMax : null,
      targetMax: { amount: round1(estimateMax(goalBody + convertWeight(goal.weight.amount, goal.weight.unit, profile.unit), goal.reps)), unit: profile.unit }
    },
    profile,
    bodyweight,
    schedule: buildSchedule({ weeks: goal.weeks, profile, today, startDate: goal.startDate }),
    exercises,
    musclePriority: priority.map(({ muscleId, name, weeklySets, daysSinceLastWorked, needsPriority }) => ({
      muscleId: muscleKey(muscleId), name, weeklySets, daysSinceLastWorked: Number.isFinite(daysSinceLastWorked) ? daysSinceLastWorked : null, needsPriority
    }))
  }
}

/**
 * @typedef {Object} ContextExercise
 * @property {string} id
 * @property {string} name
 * @property {boolean} [custom] - the person made this exercise, so its name is theirs (never sent to a model)
 * @property {string[]} equipment - the keys of the equipment it needs, all in the gym
 * @property {(string|null)} loadedEquipment - the one that takes the weight, or null
 * @property {(Equipment|null)} load - the weights it can be set to: its own machine's (gymProfile machines) or its
 * equipment's; null for a bodyweight exercise. `load.assisted`: the weight is a counterweight (less is harder)
 * @property {Array<{muscleId: string, groupId: string, name: string, share: number}>} muscles - share of the work,
 * 0-100; muscleId is the muscle's key, groupId its group's key (its parent, or itself)
 * @property {({date: string, sets: (number|null), reps: (number|null), weight: ({amount: number, unit: string}|null)}|null)} last
 * @property {({amount: number, unit: string}|null)} estimatedMax - in the profile's unit; null on an assisted machine.
 * On a bodyweight exercise in profile.repMaxes or profile.addedWeight: of bodyweight plus any added weight (null
 * without a bodyweight)
 * @property {string} [addedEquipment] - what takes added weight on a bodyweight exercise (dip_belt; profile.addedWeight)
 * @property {Equipment} [addedLoad] - the weights it can add; the exercise is done with one or without (weight null)
 * @property {({reps: number, weight: {amount: number, unit: string}}|null)} [startingPoint] - on an assisted exercise
 * with an unassisted version (profile.assistedVersions): the counterweight for about that many hard reps
 */

/**
 * @typedef {Object} PlanContext
 * @property {string} today - 'YYYY-MM-DD'
 * @property {Object} goal - the goal with its exercise's name, its estimated max now and the max the target implies
 * @property {GymProfile} profile
 * @property {({amount: number, unit: string, date: (string|null)}|null)} bodyweight - the latest on or before today,
 * in the profile's unit
 * @property {ScheduleWeek[]} schedule - each week's start, phase and kind (build, lighter, taper, test)
 * @property {ContextExercise[]} exercises
 * @property {Array<Object>} musclePriority
 */
