import { addDays } from '../dates/addDays.ts'
import { weekdayOf } from '../dates/weekdayOf.ts'
import { dayNumberOf } from '../planner/checks/dayNumberOf.ts'
import type { ExerciseId, PlannedDay } from '../records/types.ts'
import type { MadePlan } from './types.ts'

/**
 * The workouts of a made plan with their dates, like the planned days they become.
 * @param madePlan
 * @param names - The exercises' names.
 * @returns The days in date order.
 */
export const madePlanDays = ({ plan, schedule, isExample }: MadePlan, names: ReadonlyMap<string, string>): PlannedDay[] =>
  plan.weeks.flatMap(({ days }, index) => {
    const scheduled = schedule[index]
    if (!scheduled) return []
    const { week, startDate, kind } = scheduled
    return days.map(({ dayOfWeek, exercises }): PlannedDay => ({
      date: addDays(startDate, dayNumberOf(0, dayOfWeek, weekdayOf(startDate)) - 1),
      week,
      kind,
      exercises: exercises.map(({ exerciseId, sets, reps, weight }) => ({
        exercise_id: exerciseId as ExerciseId,
        name: names.get(exerciseId) ?? 'Unknown exercise',
        sets,
        reps,
        ...(weight ? { weight: String(weight.amount) as `${number}`, unit: weight.unit } : {})
      })),
      ...(isExample ? { isExample } : {})
    }))
  }).toSorted((a, b) => a.date.localeCompare(b.date))
