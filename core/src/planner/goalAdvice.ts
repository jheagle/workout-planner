import { parseDate } from '../dates/parseDate.ts'
import { roundToEquipment } from '../gym/roundToEquipment.ts'
import { STEP_ROOM } from '../gym/stepRoom.ts'
import type { LoadSteps, SetWeight } from '../gym/types.ts'
import { estimateMax } from '../progress/estimateMax.ts'
import { convertWeight } from '../units/convertWeight.ts'
import { buildSchedule } from './buildSchedule.ts'
import { LIMITS } from './checks/limits.ts'
import { weightLoad } from './checks/weightLoad.ts'
import { reachableMax } from './reachableMax.ts'
import type { PlanContext } from './types.ts'

/** What fits better than a goal that's out of reach. */
export type GoalAdvice = {
  /** How many weeks the goal takes. Null when it's more than one plan can have. */
  weeks: number | null,
  /**
   * The heaviest weight within reach in the goal's own weeks, for its reps, that the equipment can make. A plan works up to
   * this one, also when the person keeps their goal: the pace stays safe. Null when even its lightest is too heavy.
   */
  weight: SetWeight | null,
  /** It's more than they can lift now, so it's worth suggesting as a milestone. */
  isMilestone: boolean
}

/** The heaviest weight the equipment can make that isn't more than this one. Null when its lightest is. */
const roundDown = (weight: SetWeight, load: LoadSteps): SetWeight | null => {
  const nearest = roundToEquipment(weight, load)
  if (nearest.amount <= convertWeight(weight.amount, weight.unit, load.unit) + STEP_ROOM) return nearest
  return nearest.amount > load.min ? roundToEquipment({ ...nearest, amount: nearest.amount - load.step }, load) : null
}

/**
 * What to suggest when a goal's weight can't be reached in its weeks: more time, or a milestone for this plan and a new plan
 * after it. For a goal that checkGoal finds nothing else wrong with.
 * @returns null when the goal is within reach, or there's no estimated max to judge it by
 */
export const goalAdvice = ({ goal, exercises, profile, schedule, bodyweight, today }: PlanContext): GoalAdvice | null => {
  const exercise = exercises.find(({ id }) => id === goal.exerciseId)
  const load = exercise && weightLoad(exercise)
  const now = exercise?.estimatedMax?.amount
  const from = parseDate(today)
  if (!load || !now || !from) return null

  const reachable = reachableMax(now, schedule)
  if (goal.targetMax.amount <= reachable) return null

  const isEnough = (weeks: number): boolean =>
    reachableMax(now, buildSchedule({ weeks, profile, today: from, startDate: goal.startDate })) >= goal.targetMax.amount
  const longer = Array.from({ length: Math.max(0, LIMITS.maxWeeks - goal.weeks) }, (_, index) => goal.weeks + 1 + index)

  // The max of a goal on a belt is bodyweight plus the belt (goalFor in buildPlanContext)
  const body = exercise.addedLoad && bodyweight ? bodyweight.amount : 0
  const forReps = (max: number): SetWeight => ({ amount: max / estimateMax(1, goal.reps) - body, unit: profile.unit })
  const weight = roundDown(forReps(reachable), load)
  return {
    weeks: longer.find(isEnough) ?? null,
    weight,
    isMilestone: weight !== null && convertWeight(weight.amount, weight.unit, profile.unit) > forReps(now).amount + STEP_ROOM
  }
}
