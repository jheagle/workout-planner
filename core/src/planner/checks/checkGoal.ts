import { parseDate } from '../../dates/parseDate.ts'
import { isAssisted } from '../../gym/isAssisted.ts'
import { WEIGHT_UNITS } from '../../units/convertWeight.ts'
import { formatAmount } from '../../units/formatAmount.ts'
import { reachableMax } from '../reachableMax.ts'
import type { ContextExercise, Goal, PlanContext, ScheduleWeek } from '../types.ts'
import { isWholeIn } from './isWholeIn.ts'
import { LIMITS } from './limits.ts'
import type { PlanError } from './types.ts'
import { weightText } from './weightText.ts'

/** The phases a goal's weeks fall in: 'all bulk', or '2 maintain, 4 cut'. */
const phaseText = (schedule: ScheduleWeek[]): string => {
  const counts = new Map<string, number>()
  for (const { phase } of schedule) counts.set(phase, (counts.get(phase) ?? 0) + 1)
  const [only] = counts.keys()
  return counts.size === 1 ? `all ${String(only)}` : [...counts].map(([phase, count]) => `${String(count)} ${phase}`).join(', ')
}

/** What's wrong with the goal itself. It's what a person filled in, so its numbers and date can be anything. */
const fieldErrors = (goal: Goal, exercise: ContextExercise | undefined, today: string): PlanError[] => {
  const errors: PlanError[] = []
  if (!exercise) {
    errors.push({ path: 'goal.exerciseId', message: `exercise ${goal.exerciseId} isn't one this gym's equipment allows` })
  } else if (isAssisted(exercise.load)) {
    errors.push({ path: 'goal.exerciseId', message: `${exercise.name} is assisted (less weight is harder); a goal is a lift that adds weight` })
  }
  if (!isWholeIn(goal.weeks, LIMITS.minWeeks, LIMITS.maxWeeks)) {
    errors.push({ path: 'goal.weeks', message: `must be a whole number of weeks from ${String(LIMITS.minWeeks)} to ${String(LIMITS.maxWeeks)}` })
  }
  if (!isWholeIn(goal.reps, 1, LIMITS.maxGoalReps)) {
    errors.push({ path: 'goal.reps', message: `must be a whole number from 1 to ${String(LIMITS.maxGoalReps)}` })
  }
  if (!(goal.weight.amount > 0) || !WEIGHT_UNITS.includes(goal.weight.unit)) {
    errors.push({ path: 'goal.weight', message: 'must be a weight above 0, in kg or lbs' })
  }
  if (goal.startDate !== undefined) {
    if (!parseDate(goal.startDate)) errors.push({ path: 'goal.startDate', message: 'must be a date as YYYY-MM-DD' })
    else if (goal.startDate < today) errors.push({ path: 'goal.startDate', message: `${goal.startDate} is in the past; today is ${today}` })
  }
  return errors
}

/**
 * Whether a goal can be planned for: its exercise is one this gym allows, and its weight can be reached in its weeks. The
 * pace is judged only on a lift with history to estimate from.
 */
export const checkGoal = (goal: Goal, context: PlanContext): PlanError[] => {
  const exercise = context.exercises.find(({ id }) => id === goal.exerciseId)
  const errors = fieldErrors(goal, exercise, context.today)
  if (errors.length || !exercise?.estimatedMax) return errors

  const now = exercise.estimatedMax.amount
  const needed = context.goal.targetMax.amount
  const reachable = reachableMax(now, context.schedule)
  if (needed <= reachable) return []
  return [{
    path: 'goal',
    message: `${String(goal.reps)} x ${weightText(goal.weight)} needs a max of about ${formatAmount(needed)} ${context.profile.unit}; ` +
      `the estimate now is ${formatAmount(now)}, and ${String(goal.weeks)} weeks (${phaseText(context.schedule)}) can realistically reach about ${formatAmount(reachable)}`
  }]
}
