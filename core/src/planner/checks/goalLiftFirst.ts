import { exerciseName } from './exerciseName.ts'
import type { PlanRule } from './types.ts'

/**
 * On a day with the goal lift, it comes first: only the profile's first exercise (a warm-up, like Joshua's pull-ups) may
 * come before it. Nothing tires its muscles before the lift the plan is building.
 */
export const goalLiftFirst: PlanRule = ({ days }, context) => {
  const { goal, profile: { firstExercise } } = context
  const after = firstExercise ? `, after ${exerciseName(context, firstExercise)} only` : ''
  return days.flatMap(({ path, day }) => {
    const at = day.exercises.findIndex(({ exerciseId }) => exerciseId === goal.exerciseId)
    if (day.exercises.slice(0, Math.max(at, 0)).every(({ exerciseId }) => exerciseId === firstExercise)) return []
    return [{
      path: `${path}.exercises[${String(at)}]`,
      message: `${exerciseName(context, goal.exerciseId)} (the goal lift) comes first in its session${after}; nothing before it tires the same muscles`
    }]
  })
}
