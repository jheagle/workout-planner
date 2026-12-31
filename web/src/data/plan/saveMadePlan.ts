import { isMadePlan } from '../../../../core/src/madePlan/isMadePlan'
import { MADE_PLAN_ID } from '../../../../core/src/madePlan/types'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import { keepStorage } from '../store/keepStorage'
import { userStore } from '../store/userStore'

/**
 * Keep a made plan on this device, encrypted, until the user chooses. It takes the place of the one before.
 * @throws When it can't be right, or can't be stored. Then the one before stays.
 */
export const saveMadePlan = async (madePlan: MadePlan): Promise<void> => {
  if (!isMadePlan(madePlan)) throw new Error("This plan can't be saved")
  await (await userStore()).save([{ table: 'made_plans', put: { _id: MADE_PLAN_ID, ...madePlan } }])
  keepStorage()
}
