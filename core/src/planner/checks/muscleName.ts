import type { PlanContext } from '../types.ts'

/** A muscle's name, or its id when no exercise works it. */
export const muscleName = ({ exercises }: Pick<PlanContext, 'exercises'>, muscleId: string): string =>
  exercises.flatMap(({ muscles }) => muscles).find(muscle => muscle.muscleId === muscleId)?.name ?? muscleId
