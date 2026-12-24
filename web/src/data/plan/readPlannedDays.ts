import type { DateString } from '../../../../core/src/dates/types'
import { plannedDays } from '../../../../core/src/plan/plannedDays'
import type { Plan, PlannedDay, PlannedWorkout } from '../../../../core/src/records/types'
import { withOwnExercises } from '../exercises/withOwnExercises'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'

/**
 * The next days of the user's active plan, from this device.
 * @param from - The first day.
 * @returns The planned days, in date order; none when there's no active plan.
 * @throws When the exercises or the user's data can't be read.
 */
export const readPlannedDays = async (from: DateString): Promise<PlannedDay[]> => {
  const [{ exercises }, store] = await Promise.all([fetchSharedData(), userStore()])
  return plannedDays(store.read('plans') as Plan[], store.read('planned_workouts') as PlannedWorkout[], withOwnExercises(exercises, store), from)
}
