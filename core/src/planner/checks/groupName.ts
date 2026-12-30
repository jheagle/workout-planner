import type { PlanContext } from '../types.ts'

/** A muscle group's name, or its id when no exercise works it. A muscle's name starts with its group's (Pectorals: Upper chest). */
export const groupName = ({ exercises }: Pick<PlanContext, 'exercises'>, groupId: string): string =>
  exercises.flatMap(({ muscles }) => muscles).find(muscle => muscle.groupId === groupId)?.name.split(': ')[0] ?? groupId
