import { ACTIVITY_MUSCLE_GROUPS } from '../../../core/src/planner/activityMuscles.ts'
import { LIMITS } from '../../../core/src/planner/checks/limits.ts'
import { WEIGHT_UNITS } from '../../../core/src/units/convertWeight.ts'
import { Refused } from '../http/Refused.ts'
import { fields } from './fields.ts'
import { isStyleText } from './isStyleText.ts'
import { limits } from './limits.ts'

const { key, line, list, number, oneOf, orNone, orNull, shape, whole } = fields

const name = line(limits.name)
const count = number(0, 100_000)
const amount = number(-100_000, 100_000)
const weekday = whole(1, 7)
const unit = oneOf(WEIGHT_UNITS)
const weight = shape({ amount, unit })
const load = shape({ unit, min: amount, step: amount, max: orNone(amount), assisted: orNone(fields.yesNo) })

const exercise = shape({
  id: key,
  name,
  equipment: list(key, limits.muscles),
  loadedEquipment: orNull(key),
  load: orNull(load),
  muscles: list(shape({ muscleId: key, groupId: key, name, share: number(0, 100) }), limits.muscles),
  last: orNull(shape({ weeksAgo: count, sets: orNull(count), reps: orNull(count), weight: orNull(weight) })),
  estimatedMax: orNull(weight),
  addedEquipment: orNone(key),
  addedLoad: orNone(load),
  startingPoint: orNone(shape({ reps: count, weight: orNull(weight) }))
})

const profile = shape({
  unit,
  daysPerWeek: weekday,
  trainingDays: orNone(list(weekday, 7)),
  sessionMinutes: number(1, 24 * 60),
  style: (value, path) => {
    // Its own check, since a request may only have the app's fixed words here
    if (typeof value !== 'string' || !isStyleText(value)) throw new Refused(400, `${path} isn't a text it can be`)
    return value
  },
  setsPerExercise: orNone(shape({ min: count, max: count })),
  minDaysPerMuscle: orNone(count),
  firstExercise: orNone(key),
  otherTraining: list(shape({ dayOfWeek: weekday, activity: oneOf(Object.keys(ACTIVITY_MUSCLE_GROUPS)) }), limits.muscles),
  repMaxes: fields.byKey(count, limits.exercises),
  mustInclude: orNone(list(key, limits.exercises)),
  prefer: orNone(list(key, limits.exercises))
})

const request = shape({
  goal: shape({
    exerciseId: key,
    name: orNull(name),
    weight,
    reps: whole(1, LIMITS.maxGoalReps),
    weeks: whole(LIMITS.minWeeks, LIMITS.maxWeeks),
    estimatedMax: orNull(weight),
    targetMax: weight
  }),
  profile,
  bodyweight: orNull(weight),
  firstWeekday: weekday,
  schedule: list(shape({ week: whole(1, LIMITS.maxWeeks), kind: oneOf(['build', 'lighter', 'taper', 'test']), maxRisePercent: number(0, 100) }), LIMITS.maxWeeks),
  exercises: list(exercise, limits.exercises),
  musclePriority: list(shape({ muscleId: key, name, weeklySets: count, weeksSinceLastWorked: orNull(count), needsPriority: fields.yesNo }), limits.muscles)
})

/**
 * A plan request as the app makes it (core's planRequest): these fields and no others, each one what it can be. So a sign-in can't
 * use our key for other questions, and a field nobody agreed to doesn't reach the AI provider (WP/security-design, D6).
 * @param value - The body's request.
 * @throws {Refused} When anything else is in it.
 */
export const readPlanRequest = (value: unknown): ReturnType<typeof request> => request(value, 'request')
