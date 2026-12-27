import { localDate } from '../../../../core/src/dates/localDate'
import type { ExerciseToDo } from '../../../../core/src/plan/exercisesToDo'
import { againToDo, plannedToDo } from '../../../../core/src/plan/exercisesToDo'
import type { PlannedDay } from '../../../../core/src/records/types'
import { readPastWorkouts } from '../progress/readPastWorkouts'
import { readPlannedDays } from './readPlannedDays'
import type { StartedWorkout } from './startedWorkout'

export type WorkoutToDo = StartedWorkout & {
  exercises: ExerciseToDo[],
  /** The day of the plan it's from. */
  day?: PlannedDay
}

/**
 * A workout's exercises, to do today.
 * @param workout - The day of the plan, or the past day to do again.
 * @returns Nothing when that day has none.
 * @throws When the exercises or the user's data can't be read.
 */
export const readWorkoutToDo = async ({ from, date }: StartedWorkout): Promise<WorkoutToDo | undefined> => {
  if (from === 'past') {
    const { workouts, names } = await readPastWorkouts(localDate())
    const past = workouts.find(each => each.date === date)
    return past && { from, date, exercises: againToDo(past, names) }
  }
  const day = (await readPlannedDays(date)).find(each => each.date === date)
  return day && { from, date, day, exercises: plannedToDo(day.exercises ?? []) }
}
