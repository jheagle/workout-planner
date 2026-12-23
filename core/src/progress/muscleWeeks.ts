import { addDays } from '../dates/addDays.ts'
import { mondayOf } from '../dates/mondayOf.ts'
import type { DateString } from '../dates/types.ts'
import type { ExerciseMuscle, Muscle, Workout } from '../records/types.ts'
import { rankedMuscles } from '../rules/rankedMuscles.ts'
import type { MuscleWeeks } from './types.ts'

/**
 * The weighted sets each muscle got in each week, counted as musclePriority does: a row's sets times the muscle's
 * share of the exercise, so 3 sets of bench press can give the chest 3 and the front deltoid 1.5.
 * @param muscles - every muscle
 * @param links - which muscles each exercise works, and how much (0-100)
 * @param workouts - every logged workout; ones with no date are left out
 * @param count - how many weeks to give, up to the last one with a workout
 * @returns every muscle that is counted, in the order given, with only the weeks it was worked in, oldest first
 */
export const muscleWeeks = (muscles: Muscle[], links: ExerciseMuscle[], workouts: Workout[], count: number): MuscleWeeks[] => {
  const last = workouts.reduce<DateString | undefined>((latest, { date }) => date && (!latest || date > latest) ? date : latest, undefined)
  const first = last && addDays(mondayOf(last), (1 - count) * 7)
  const sets = new Map<string, Map<DateString, number>>()
  for (const { exercise_id: exerciseId, date, sets: done = 1 } of workouts) {
    if (!date || !first || date < first) continue
    const week = mondayOf(date)
    for (const link of links) {
      if (link.exercise_id !== exerciseId) continue
      const weeks = sets.get(link.muscle_id) ?? new Map<DateString, number>()
      weeks.set(week, (weeks.get(week) ?? 0) + done * link.muscle_rank / 100)
      sets.set(link.muscle_id, weeks)
    }
  }
  return rankedMuscles(muscles).map(({ muscle, name }) => ({
    name,
    weeks: [...sets.get(muscle._id) ?? []]
      .map(([week, amount]) => ({ week, sets: Math.round(amount * 10) / 10 }))
      .toSorted((a, b) => a.week.localeCompare(b.week))
  }))
}
