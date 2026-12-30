import { isPlanAnswers } from '../../../../core/src/planAnswers/isPlanAnswers'
import { PLAN_ANSWERS_ID } from '../../../../core/src/planAnswers/types'
import type { PlanAnswers } from '../../../../core/src/planAnswers/types'
import type { StoreView } from '../store/types'

/**
 * What the user has answered so far to the questions before a plan.
 * @param store - The user's data, from userStore.
 * @returns Nothing answered when there's nothing, or when it can't be right (a newer version of the app wrote it, say).
 */
export const readPlanAnswers = (store: StoreView): PlanAnswers => {
  const row = store.read('plan_answers').find(({ _id }) => _id === PLAN_ANSWERS_ID)
  if (!isPlanAnswers(row)) return {}
  const { goal, liftNow, trainingDays, sessionMinutes, equipment, avoid, bodyweight } = row
  return { goal, liftNow, trainingDays, sessionMinutes, equipment, avoid, bodyweight }
}
