import type { PlanContext } from '../types.ts'

/** An exercise's name, or its id when the context doesn't have it (the gym can't do it, or it's a no-go). */
export const exerciseName = ({ exercises }: Pick<PlanContext, 'exercises'>, exerciseId: string): string =>
  exercises.find(({ id }) => id === exerciseId)?.name ?? exerciseId
