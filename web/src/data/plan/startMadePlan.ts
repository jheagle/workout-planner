import type { DateString } from '../../../../core/src/dates/types'
import { editsToUsePlan } from '../../../../core/src/madePlan/editsToUsePlan'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { Plan } from '../../../../core/src/records/types'
import { keepStorage } from '../store/keepStorage'
import { userStore } from '../store/userStore'
import { readMadePlan } from './readMadePlan'

/**
 * Use the plan that was made: its workouts become the planned ones, in place of those of the plan before it. All of it is saved,
 * or nothing.
 * @param madePlan - The one they saw.
 * @param today
 * @throws When it isn't the one that waits any more, maybe since another tab just used it, or it can't be stored.
 */
export const startMadePlan = async (madePlan: MadePlan, today: DateString): Promise<void> => {
  await (await userStore()).save(now => {
    const kept = readMadePlan(now)
    if (kept?.madeFrom !== madePlan.madeFrom || kept.made !== madePlan.made) throw new Error('This plan is not waiting any more')
    return editsToUsePlan(kept, now.read('plans') as Plan[], today)
  })
  keepStorage()
}
