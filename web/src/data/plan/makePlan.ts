import { localDate } from '../../../../core/src/dates/localDate'
import type { DateString } from '../../../../core/src/dates/types'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { GoalAdvice } from '../../../../core/src/planner/goalAdvice'
import { goalAdvice } from '../../../../core/src/planner/goalAdvice'
import { serverAddress } from '../account/serverAddress'
import { userStore } from '../store/userStore'
import { askAndKeepPlan } from './askAndKeepPlan'
import { dropWaitingPlan } from './dropWaitingPlan'
import { goOnWithPlan } from './goOnWithPlan'
import { PlannerProblem } from './PlannerProblem'
import { readMadePlan } from './readMadePlan'
import { readPlanContext } from './readPlanContext'
import { readPlanFingerprint } from './readPlanFingerprint'
import { readWaitingPlan } from './waitingPlan'

type Options = {
  today: Date,
  /** Only a day they picked. */
  startDate?: DateString | undefined,
  /** They know the goal is out of reach and go on with it. The plan works up to the heaviest weight that isn't. */
  isOwnDecision: boolean,
  /** Stops it. With Paused as the reason, the server goes on and they can come back to it. */
  signal: AbortSignal
}

/**
 * Make a plan from the user's answers and log, and keep it until they choose. When nothing changed since the one that's kept,
 * that one is the answer, and nobody is asked. One that's still being made for the same choice is waited for.
 * @returns The plan, or what fits better when the goal is out of reach. Then nothing was asked or saved.
 * @throws When it's stopped with the signal, an answer is missing, or no plan came out. Then the one that was kept stays.
 */
export const makePlan = async ({ today, startDate, isOwnDecision, signal }: Options): Promise<{ madePlan: MadePlan } | { advice: GoalAdvice }> => {
  const waiting = readWaitingPlan()
  if (waiting?.startDate === startDate && waiting?.isOwnDecision === isOwnDecision) {
    try {
      const madePlan = await goOnWithPlan(signal)
      if (madePlan) return { madePlan }
    } catch (error) {
      // It's gone, and they want one: a new one, then
      if (!(error instanceof PlannerProblem) || error.reason !== 'gone') throw error
    }
  }
  const madeFrom = await readPlanFingerprint(startDate)
  const kept = readMadePlan(await userStore())
  // A server may have a planner by now, so an example isn't the answer there
  if (kept?.madeFrom === madeFrom && !(kept.isExample && serverAddress())) return { madePlan: kept }

  const wanted = await readPlanContext(today, startDate ? { startDate } : {})
  if (!wanted) throw new Error('An answer is missing')
  const advice = goalAdvice(wanted)
  if (advice && !(isOwnDecision && advice.weight)) return { advice }
  await dropWaitingPlan()
  return { madePlan: await askAndKeepPlan({ madeFrom, today: localDate(today), startDate, isOwnDecision }, signal) }
}
