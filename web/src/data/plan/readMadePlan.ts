import { isMadePlan } from '../../../../core/src/madePlan/isMadePlan'
import { MADE_PLAN_ID } from '../../../../core/src/madePlan/types'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { StoreView } from '../store/types'

/**
 * The plan that was made for the user and waits for their choice.
 * @param store - The user's data, from userStore.
 * @returns null when there is none, or when it can't be right (a newer version of the app wrote it, say).
 */
export const readMadePlan = (store: StoreView): MadePlan | null => {
  const row = store.read('made_plans').find(({ _id }) => _id === MADE_PLAN_ID)
  if (!isMadePlan(row)) return null
  const { plan, goal, schedule, made, madeFrom, isExample } = row
  return { plan, goal, schedule, made, madeFrom, ...(isExample ? { isExample } : {}) }
}
