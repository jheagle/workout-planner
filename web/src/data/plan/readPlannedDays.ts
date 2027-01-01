import type { DateString } from '../../../../core/src/dates/types'
import { plannedDays } from '../../../../core/src/plan/plannedDays'
import type { Plan, PlannedDay, PlannedWorkout } from '../../../../core/src/records/types'
import { workoutFocus } from '../../../../core/src/rules/workoutFocus'
import { withOwnExercises } from '../exercises/withOwnExercises'
import { withUnsaidEquipment } from '../exercises/withUnsaidEquipment'
import { withOwnMuscles } from '../exercises/withOwnMuscles'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'

/**
 * The days left of the user's active plan, from this device.
 * @param from - The first day.
 * @returns The planned days, in date order; none when there's no active plan.
 * @throws When the exercises or the user's data can't be read.
 */
export const readPlannedDays = async (from: DateString): Promise<PlannedDay[]> => {
  const [shared, store] = await Promise.all([fetchSharedData(), userStore()])
  const { exercises, muscles, exerciseMuscle } = shared
  const days = plannedDays(store.read('plans') as Plan[], store.read('planned_workouts') as PlannedWorkout[], withOwnExercises(exercises, store), from)
  const links = withOwnMuscles(exerciseMuscle, store)
  return days.map(day => {
    const planned = withUnsaidEquipment(day.exercises ?? [], shared)
    const focus = workoutFocus(planned, muscles, links)
    return { ...day, exercises: planned, ...(focus ? { focus } : {}) }
  })
}
