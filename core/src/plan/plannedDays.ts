import type { DateString } from '../dates/types.ts'
import type { Exercise, Plan, PlannedDay, PlannedExercise, PlannedWorkout } from '../records/types.ts'

/**
 * The next days of the active plan, each with its exercises in order.
 * @param plans - Every plan. When several are active, the newest counts.
 * @param plannedWorkouts - The planned exercises of any plan.
 * @param exercises - For the names.
 * @param from - The first day to give, usually today.
 * @param count - How many planned days to give.
 * @returns The days in date order; none without an active plan.
 */
export const plannedDays = (plans: Plan[], plannedWorkouts: PlannedWorkout[], exercises: Exercise[], from: DateString, count = 2): PlannedDay[] => {
  const plan = plans.filter(({ status }) => status === 'active').toSorted((a, b) => b.created.localeCompare(a.created))[0]
  if (!plan) return []
  const names = new Map(exercises.map(({ _id, name }) => [_id, name]))
  const days = new Map<DateString, PlannedDay & { exercises: PlannedExercise[] }>()
  const rows = plannedWorkouts
    .filter(({ plan_id, date }) => plan_id === plan._id && date >= from)
    .toSorted((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
  for (const { date, week, kind, exercise_id, sets, reps, weight, unit } of rows) {
    const day = days.get(date) ?? { date, week, kind, exercises: [] }
    day.exercises.push({
      exercise_id,
      name: names.get(exercise_id) ?? 'Unknown exercise', sets, reps, ...(weight === undefined ? {} : { weight }), ...(unit === undefined ? {} : { unit })
    })
    days.set(date, day)
  }
  return [...days.values()].slice(0, count)
}
