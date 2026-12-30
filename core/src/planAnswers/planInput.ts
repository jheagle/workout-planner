import type { GymProfile } from '../gym/types.ts'
import type { Goal } from '../planner/types.ts'
import type { Workout } from '../records/types.ts'
import { convertWeight } from '../units/convertWeight.ts'
import type { WeightUnit } from '../units/types.ts'
import { roundTenth } from '../utilities/roundTenth.ts'
import type { PlanAnswers, StatedLift } from './types.ts'

/** What buildPlanContext needs from the person, besides their records. */
export type PlanInput = { goal: Goal, profile: GymProfile, stated: Workout[] }

/** What they say they lift, as the one set it would be. It's never stored, so its _id doesn't matter. */
const asWorkout = ({ exerciseId, weight, reps, date }: StatedLift): Workout =>
  ({ _id: exerciseId, exercise_id: exerciseId, date, sets: 1, reps, weight: weight.amount, unit: weight.unit })

/**
 * The goal and the gym profile that someone's answers come to.
 * @param answers
 * @param unit - what they want to see plans in
 * @returns null while an answer that every plan needs is missing
 */
export const planInput = (answers: PlanAnswers, unit: WeightUnit): PlanInput | null => {
  const { goal, liftNow, trainingDays, sessionMinutes, equipment, avoid, bodyweight } = answers
  if (!goal || !trainingDays || !sessionMinutes || !equipment) return null
  return {
    goal,
    profile: {
      unit,
      daysPerWeek: trainingDays.length,
      trainingDays,
      sessionMinutes,
      equipment,
      ...(avoid ? { avoid } : {}),
      ...(bodyweight ? { bodyweight: { amount: roundTenth(convertWeight(bodyweight.amount, bodyweight.unit, unit)), unit } } : {})
    },
    stated: liftNow ? [asWorkout(liftNow)] : []
  }
}
