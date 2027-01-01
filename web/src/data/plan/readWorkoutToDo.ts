import { localDate } from '../../../../core/src/dates/localDate'
import type { ExerciseToDo } from '../../../../core/src/plan/exercisesToDo'
import { againToDo, plannedToDo } from '../../../../core/src/plan/exercisesToDo'
import type { PlannedDay } from '../../../../core/src/records/types'
import { withUnsaidEquipment } from '../exercises/withUnsaidEquipment'
import { readPastWorkouts } from '../progress/readPastWorkouts'
import { fetchSharedData } from '../shared/fetchSharedData'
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
    const [{ workouts, names }, shared] = await Promise.all([readPastWorkouts(localDate()), fetchSharedData()])
    const past = workouts.find(each => each.date === date)
    return past && { from, date, exercises: withUnsaidEquipment(againToDo(past, names), shared) }
  }
  const day = (await readPlannedDays(date)).find(each => each.date === date)
  return day && { from, date, day, exercises: plannedToDo(day.exercises ?? []) }
}
