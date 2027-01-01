import { examplePlan } from '../../../../core/src/madePlan/examplePlan'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { PlanContext } from '../../../../core/src/planner/types'
import { t } from '../../text/t'
import { serverAddress } from '../account/serverAddress'
import { askServerPlanner } from './askServerPlanner'
import { wait } from './wait'

/** Long enough to see the wait, and to try Stop. */
const EXAMPLE_MS = 5000

/**
 * Have a plan made by the server's AI planner. Without a server, or when it has no planner, it's an example, made here.
 * @param context
 * @param signal
 * @param waiting - To go on with one that was asked for, or to hear when it started. An example doesn't use it.
 * @throws {PlannerProblem} When no plan came and they can do something about it.
 * @throws When it's stopped with the signal, or no plan came out.
 */
export const askPlanner = async (context: PlanContext, signal: AbortSignal, waiting?: Parameters<typeof askServerPlanner>[3]): Promise<Pick<MadePlan, 'plan' | 'isExample'>> => {
  signal.throwIfAborted()
  const address = serverAddress()
  const plan = address ? await askServerPlanner(address, context, signal, waiting) : null
  if (plan) return { plan }
  await wait(EXAMPLE_MS, signal)
  return { plan: examplePlan(context, t('made.exampleSummary')), isExample: true }
}
