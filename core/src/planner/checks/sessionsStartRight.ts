import { exerciseName } from './exerciseName.ts'
import type { PlanRule } from './types.ts'

/** When the profile names a first exercise, every session starts with it. */
export const sessionsStartRight: PlanRule = ({ days }, context) => {
  const { firstExercise } = context.profile
  if (!firstExercise) return []
  return days
    .filter(({ day: { exercises: [first] } }) => first && first.exerciseId !== firstExercise)
    .map(({ path }) => ({ path: `${path}.exercises[0]`, message: `every session starts with ${exerciseName(context, firstExercise)}` }))
}
