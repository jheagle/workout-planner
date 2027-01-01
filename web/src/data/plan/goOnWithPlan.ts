import type { MadePlan } from '../../../../core/src/madePlan/types'
import { askAndKeepPlan } from './askAndKeepPlan'
import { readWaitingPlan } from './waitingPlan'

/**
 * Go on with the plan that was asked for before the app was closed. Nothing new is asked for.
 * @returns The plan, or null when none was waited for.
 * @throws When it's stopped with the signal, or no plan came out.
 */
export const goOnWithPlan = async (signal: AbortSignal): Promise<MadePlan | null> => {
  const waiting = readWaitingPlan()
  if (!waiting) return null
  const { id, ...asked } = waiting
  return askAndKeepPlan(asked, signal, id)
}
