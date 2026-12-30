import { addDays } from '../dates/addDays.ts'
import type { DateString } from '../dates/types.ts'
import type { EquipmentKey } from '../gym/types.ts'
import { HISTORY_DAYS } from '../planner/contextExercise.ts'
import type { PlanAnswers } from './types.ts'

/** The questions before a first plan, in order. */
export const QUESTIONS = ['goal', 'week', 'equipment', 'avoid'] as const
export type Question = (typeof QUESTIONS)[number]

/** What's known about the goal's lift. */
type GoalLift = {
  /** hasRecentLift. */
  isLogged: boolean,
  needs: EquipmentKey[]
}

/** The first question that still needs an answer, or a new one since another answer changed. Null when a plan can be made. */
export const openQuestion = ({ goal, liftNow, trainingDays, sessionMinutes, equipment, avoid }: PlanAnswers, { isLogged, needs }: GoalLift, today: DateString): Question | null => {
  if (!goal) return 'goal'
  const isStated = liftNow?.exerciseId === goal.exerciseId && liftNow.date >= addDays(today, -HISTORY_DAYS)
  if (!isLogged && !isStated) return 'goal'
  if (!trainingDays || !sessionMinutes) return 'week'
  if (!equipment || needs.some(key => !equipment[key])) return 'equipment'
  // An empty list is an answer: nothing to avoid
  return !avoid || avoid.includes(goal.exerciseId) ? 'avoid' : null
}
