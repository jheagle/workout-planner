import type { PlanRule } from './types.ts'

/** Every exercise is one from the context, which already leaves out the no-gos. */
export const exercisesAreKnown: PlanRule = ({ unknown }) =>
  unknown.map(({ path, item }) => ({ path: `${path}.exerciseId`, message: `${item.exerciseId} isn't an exercise in the context` }))
