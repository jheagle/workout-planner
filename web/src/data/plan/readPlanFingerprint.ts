import type { DateString } from '../../../../core/src/dates/types'
import { planFingerprint } from '../../../../core/src/madePlan/planFingerprint'
import type { BodyWeight, Workout } from '../../../../core/src/records/types'
import { userStore } from '../store/userStore'
import { readPreferredUnit } from '../units/readPreferredUnit'
import { readPlanAnswers } from './readPlanAnswers'

/**
 * What a plan would be made from now. When a made plan's madeFrom is the same, that plan is still the answer.
 * @param startDate - The day they picked to start, if they did.
 * @throws When the user's data can't be read.
 */
export const readPlanFingerprint = async (startDate?: DateString): Promise<string> => {
  const store = await userStore()
  return planFingerprint({
    answers: readPlanAnswers(store),
    unit: readPreferredUnit(),
    startDate,
    workouts: store.read('workouts') as Workout[],
    bodyWeights: store.read('body_weights') as BodyWeight[]
  })
}
