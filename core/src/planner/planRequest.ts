import type { DateString } from '../dates/types.ts'
import type { GymProfile, LoadSteps, SetWeight } from '../gym/types.ts'
import type { ExerciseId } from '../records/types.ts'
import { ACTIVITY_MUSCLE_GROUPS } from './activityMuscles.ts'
import { firstWeekday } from './checks/firstWeekday.ts'
import { hideNames } from './hideNames.ts'
import { PHASE_PACE } from './phasePace.ts'
import { styleText } from './styleText.ts'
import type { ContextExercise, PlanContext } from './types.ts'

const MILLISECONDS_PER_WEEK = 7 * 24 * 60 * 60 * 1000

// Every field is copied by name, never with a spread: a field added to the context or the profile later stays on the device
// until someone adds it here (and to the list in planRequest.test.ts)
const weightFields = (weight: SetWeight | null) => weight && { amount: weight.amount, unit: weight.unit }

const loadFields = ({ unit, min, step, max, assisted }: LoadSteps) => ({ unit, min, step, max, assisted })

const weeksBetween = (from: DateString, to: DateString) => Math.floor((Date.parse(to) - Date.parse(from)) / MILLISECONDS_PER_WEEK)

const exerciseFields = ({ id, name, equipment, loadedEquipment, load, muscles, last, estimatedMax, addedEquipment, addedLoad, startingPoint }: ContextExercise, today: DateString) => ({
  id,
  name,
  equipment,
  loadedEquipment,
  load: load && loadFields(load),
  muscles: muscles.map(({ muscleId, groupId, name, share }) => ({ muscleId, groupId, name, share })),
  last: last && { weeksAgo: weeksBetween(last.date, today), sets: last.sets, reps: last.reps, weight: weightFields(last.weight) },
  estimatedMax: weightFields(estimatedMax),
  addedEquipment,
  addedLoad: addedLoad && loadFields(addedLoad),
  startingPoint: startingPoint ? { reps: startingPoint.reps, weight: weightFields(startingPoint.weight) } : undefined
})

const profileFields = (profile: GymProfile, exerciseIds: Set<string>) => {
  const known = (ids?: ExerciseId[]) => ids?.filter(id => exerciseIds.has(id))
  return {
    unit: profile.unit,
    daysPerWeek: profile.daysPerWeek,
    trainingDays: profile.trainingDays,
    sessionMinutes: profile.sessionMinutes,
    style: styleText(profile.style),
    setsPerExercise: profile.setsPerExercise && { min: profile.setsPerExercise.min, max: profile.setsPerExercise.max },
    minDaysPerMuscle: profile.minDaysPerMuscle,
    firstExercise: profile.firstExercise,
    // Only the activities the checks know, so nothing a person typed
    otherTraining: (profile.otherTraining ?? [])
      .filter(({ activity }) => Object.hasOwn(ACTIVITY_MUSCLE_GROUPS, activity))
      .map(({ dayOfWeek, activity }) => ({ dayOfWeek, activity })),
    repMaxes: Object.fromEntries(Object.entries(profile.repMaxes ?? {}).filter(([id]) => exerciseIds.has(id))),
    mustInclude: known(profile.mustInclude),
    prefer: known(profile.prefer)
  }
}

/**
 * What a plan request says about a person: the allowed fields of the context, and nothing else (WP-35, design D6 in tm doc
 * WP/security-design). The checks keep using the whole context, on the person's side.
 *
 * Left out on purpose: every date (a last session is so many weeks ago, weeks are numbers and only say which weekday they start on), the names a person typed
 * (hideNames), their height, the no-gos (those exercises just aren't in the list), and whether they are cutting or bulking
 * (a week only says how fast weights may rise).
 * @param context
 * @returns ready for JSON, which leaves out the fields without a value
 */
export const planRequest = (context: PlanContext) => {
  const { goal, profile, bodyweight, schedule, exercises, musclePriority, today } = hideNames(context)
  return {
    goal: {
      exerciseId: goal.exerciseId,
      name: goal.name,
      weight: weightFields(goal.weight),
      reps: goal.reps,
      weeks: goal.weeks,
      estimatedMax: weightFields(goal.estimatedMax),
      targetMax: weightFields(goal.targetMax)
    },
    profile: profileFields(profile, new Set(exercises.map(({ id }) => id))),
    bodyweight: weightFields(bodyweight),
    firstWeekday: firstWeekday({ schedule }),
    schedule: schedule.map(({ week, phase, kind }) => ({ week, kind, maxRisePercent: Math.round(PHASE_PACE[phase].maxJump * 1000) / 10 })),
    exercises: exercises.map(exercise => exerciseFields(exercise, today)),
    musclePriority: musclePriority.map(({ muscleId, name, weeklySets, daysSinceLastWorked, needsPriority }) =>
      ({ muscleId, name, weeklySets, weeksSinceLastWorked: daysSinceLastWorked === null ? null : Math.floor(daysSinceLastWorked / 7), needsPriority }))
  }
}
