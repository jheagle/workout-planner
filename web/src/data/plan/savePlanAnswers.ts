import { isPlanAnswers } from '../../../../core/src/planAnswers/isPlanAnswers'
import { PLAN_ANSWERS_ID } from '../../../../core/src/planAnswers/types'
import type { PlanAnswers } from '../../../../core/src/planAnswers/types'
import { keepStorage } from '../store/keepStorage'
import { userStore } from '../store/userStore'
import { dropWaitingPlan } from './dropWaitingPlan'
import { readPlanAnswers } from './readPlanAnswers'

/**
 * Save one or more of the answers on this device, encrypted. The others stay as they are. A plan that's being made isn't waited for
 * any more, since it's for the answers before.
 * @param answers - The ones that changed. One that is undefined is cleared.
 * @throws When one of them can't be right, or they can't be stored. Then nothing changes.
 */
export const savePlanAnswers = async (answers: PlanAnswers): Promise<void> => {
  if (!isPlanAnswers(answers)) throw new Error("These answers can't be saved")
  await (await userStore()).save(now => [{ table: 'plan_answers', put: { _id: PLAN_ANSWERS_ID, ...readPlanAnswers(now), ...answers } }])
  keepStorage()
  void dropWaitingPlan()
}
