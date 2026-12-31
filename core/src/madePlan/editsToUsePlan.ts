import type { Edit } from '../changes/types.ts'
import type { DateString } from '../dates/types.ts'
import { isId } from '../records/isId.ts'
import type { Plan, PlannedWorkout } from '../records/types.ts'
import { madePlanDays } from './madePlanDays.ts'
import { planFromToday } from './planFromToday.ts'
import { MADE_PLAN_ID } from './types.ts'
import type { MadePlan } from './types.ts'

/**
 * What to save when someone uses a made plan: it becomes their active plan with its planned workouts, the plan before it is
 * replaced, and none waits for a choice any more. Nothing that was logged changes.
 * @param madePlan
 * @param plans - Every plan they have.
 * @param today
 * @throws When it has no workouts, or an exercise that can't be stored.
 */
export const editsToUsePlan = (madePlan: MadePlan, plans: Plan[], today: DateString): Edit[] => {
  const { plan: { summary }, goal, schedule, isExample } = planFromToday(madePlan, today)
  const days = madePlanDays({ ...madePlan, schedule }, new Map())
  const [first] = schedule
  if (!first || days.length === 0) throw new Error('This plan has no workouts')

  const plan = {
    _id: crypto.randomUUID(),
    created: today,
    status: 'active',
    start_date: first.startDate,
    weeks: schedule.length,
    goal_exercise_id: goal.exerciseId,
    goal_weight: String(goal.weight.amount),
    goal_unit: goal.weight.unit,
    goal_reps: goal.reps,
    summary,
    ...(isExample ? { is_example: isExample } : {})
  } satisfies Plan & Record<string, unknown>
  const workouts = days.flatMap(({ date, week, kind, exercises = [] }) => exercises.map(({ exercise_id, sets, reps, weight, unit }, order): PlannedWorkout => {
    // A backup with it couldn't be read again
    if (!isId(exercise_id)) throw new Error(`Not an exercise: ${String(exercise_id)}`)
    return { _id: crypto.randomUUID(), plan_id: plan._id, date, week, kind, exercise_id, sets, reps, order, ...(weight && unit ? { weight, unit } : {}) }
  }))
  return [
    ...plans.filter(({ status }) => status === 'active').map((old): Edit => {
      const put: Plan = { ...old, status: 'replaced' }
      return { table: 'plans', put }
    }),
    { table: 'plans', put: plan },
    ...workouts.map((put): Edit => ({ table: 'planned_workouts', put })),
    { table: 'made_plans', remove: MADE_PLAN_ID }
  ]
}
