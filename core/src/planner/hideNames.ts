import type { Load } from '../gym/types.ts'
import type { PlanContext } from './types.ts'

const withoutName = (load: Load): Load => {
  const copy = { ...load }
  delete copy.name
  return copy
}

/**
 * A plan context without the names a person typed: an exercise they made is 'custom exercise 1' (its muscles say what it
 * is), and a machine goes by its equipment. Exercises from the shared catalog keep their names. The checks' errors name
 * exercises and machines, so the errors a model reads come from this context too. WP-35, design D6.
 * @param context
 * @returns a copy: the one given stays as it is
 */
export const hideNames = (context: PlanContext): PlanContext => {
  let customs = 0
  const exercises = context.exercises.map(exercise => ({
    ...exercise,
    name: exercise.custom ? `custom exercise ${String(++customs)}` : exercise.name,
    load: exercise.load && withoutName(exercise.load),
    ...(exercise.addedLoad ? { addedLoad: withoutName(exercise.addedLoad) } : {})
  }))
  const goalExercise = exercises.find(({ id }) => id === context.goal.exerciseId)
  return { ...context, exercises, goal: { ...context.goal, name: goalExercise?.name ?? null } }
}
