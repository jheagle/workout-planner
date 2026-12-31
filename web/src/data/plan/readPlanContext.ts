import { planInput } from '../../../../core/src/planAnswers/planInput'
import { buildPlanContext } from '../../../../core/src/planner/buildPlanContext'
import type { Goal, PlanContext } from '../../../../core/src/planner/types'
import type { BodyWeight, Workout } from '../../../../core/src/records/types'
import { withOwnMuscles } from '../exercises/withOwnMuscles'
import { fetchSharedData } from '../shared/fetchSharedData'
import { userStore } from '../store/userStore'
import { readPreferredUnit } from '../units/readPreferredUnit'
import { readPlanAnswers } from './readPlanAnswers'

/**
 * What a plan for the user is built from and checked against. It stays on this device.
 *
 * The user's own exercises aren't in it: the app doesn't know what equipment they need, so a plan could ask for one without a
 * weight. What was logged with them still counts for their muscles.
 * @param today - Only its date counts.
 * @param changes - What this plan's goal has instead of what they answered: a day to start, or a weight on the way to theirs.
 * @returns null while an answer that every plan needs is missing.
 * @throws When the exercises or the user's data can't be read.
 */
export const readPlanContext = async (today: Date, changes: Partial<Pick<Goal, 'startDate' | 'weight'>> = {}): Promise<PlanContext | null> => {
  const [{ exercises, muscles, exerciseMuscle, equipment, exerciseEquipment }, store] = await Promise.all([fetchSharedData(), userStore()])
  const input = planInput(readPlanAnswers(store), readPreferredUnit())
  return input && buildPlanContext({
    ...input,
    goal: { ...input.goal, ...changes },
    rows: {
      exercises,
      muscles,
      equipment,
      exerciseEquipment,
      exerciseMuscle: withOwnMuscles(exerciseMuscle, store),
      workouts: store.read('workouts') as Workout[],
      bodyWeights: store.read('body_weights') as BodyWeight[]
    },
    today
  })
}
