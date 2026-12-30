import { PHASE_PACE } from '#core/planner/phasePace.ts'
import { ACTIVITY_MUSCLE_GROUPS } from '../planChecks.js'
import { hideNames } from './hideNames.js'
import { styleText } from './styleText.js'

const MILLISECONDS_PER_WEEK = 7 * 24 * 60 * 60 * 1000

// Every field is copied by name, never with a spread: a field added to the context or the profile later stays on the
// device until someone adds it here (and to the list in planRequest.test.js)
const weight = value => value ? { amount: value.amount, unit: value.unit } : null

const load = value => value
  ? { unit: value.unit, min: value.min, step: value.step, max: value.max, assisted: value.assisted }
  : null

const weeksBetween = (from, to) => Math.floor((Date.parse(to) - Date.parse(from)) / MILLISECONDS_PER_WEEK)

const exerciseFields = (exercise, today) => ({
  id: exercise.id,
  name: exercise.name,
  equipment: exercise.equipment.map(String),
  loadedEquipment: exercise.loadedEquipment,
  load: load(exercise.load),
  muscles: exercise.muscles.map(({ muscleId, groupId, name, share }) => ({ muscleId, groupId, name, share })),
  last: exercise.last
    ? { weeksAgo: weeksBetween(exercise.last.date, today), sets: exercise.last.sets, reps: exercise.last.reps, weight: weight(exercise.last.weight) }
    : null,
  estimatedMax: weight(exercise.estimatedMax),
  addedEquipment: exercise.addedEquipment,
  addedLoad: exercise.addedLoad ? load(exercise.addedLoad) : undefined,
  startingPoint: exercise.startingPoint ? { reps: exercise.startingPoint.reps, weight: weight(exercise.startingPoint.weight) } : undefined
})

const profileFields = (profile, exerciseIds) => {
  const known = ids => ids && ids.map(String).filter(id => exerciseIds.has(id))
  return {
    unit: profile.unit,
    daysPerWeek: profile.daysPerWeek,
    trainingDays: profile.trainingDays,
    sessionMinutes: profile.sessionMinutes,
    style: styleText(profile.style),
    setsPerExercise: profile.setsPerExercise ? { min: profile.setsPerExercise.min, max: profile.setsPerExercise.max } : undefined,
    minDaysPerMuscle: profile.minDaysPerMuscle,
    firstExercise: profile.firstExercise,
    // Only the activities the checks know, so nothing a person typed
    otherTraining: (profile.otherTraining || [])
      .filter(({ activity }) => Object.hasOwn(ACTIVITY_MUSCLE_GROUPS, activity))
      .map(({ dayOfWeek, activity }) => ({ dayOfWeek, activity })),
    repMaxes: Object.fromEntries(Object.entries(profile.repMaxes || {}).filter(([id]) => exerciseIds.has(id))),
    mustInclude: known(profile.mustInclude),
    prefer: known(profile.prefer)
  }
}

/**
 * What a plan request says about a person: the allowed fields of the context, and nothing else (WP-35, design D6 in
 * tm doc WP/security-design). The checks keep using the whole context, on the person's side.
 *
 * Left out on purpose: every date (a last session is so many weeks ago, weeks are numbers), the names a person typed
 * (hideNames), their height, the no-gos (those exercises just aren't in the list), and whether they are cutting or
 * bulking (a week only says how fast weights may rise).
 * @param {PlanContext} context
 * @returns {Object} JSON-ready; a field with no value is left out when it's turned into text
 */
export const planRequest = context => {
  const { goal, profile, bodyweight, schedule, exercises, musclePriority, today } = hideNames(context)
  return {
    goal: {
      exerciseId: goal.exerciseId,
      name: goal.name,
      weight: weight(goal.weight),
      reps: goal.reps,
      weeks: goal.weeks,
      estimatedMax: weight(goal.estimatedMax),
      targetMax: weight(goal.targetMax)
    },
    profile: profileFields(profile, new Set(exercises.map(({ id }) => id))),
    bodyweight: weight(bodyweight),
    schedule: schedule.map(({ week, phase, kind }) => ({ week, kind, maxRisePercent: Math.round(PHASE_PACE[phase].maxJump * 1000) / 10 })),
    exercises: exercises.map(exercise => exerciseFields(exercise, today)),
    musclePriority: musclePriority.map(({ muscleId, name, weeklySets, daysSinceLastWorked, needsPriority }) =>
      ({ muscleId, name, weeklySets, weeksSinceLastWorked: daysSinceLastWorked === null ? null : Math.floor(daysSinceLastWorked / 7), needsPriority }))
  }
}
