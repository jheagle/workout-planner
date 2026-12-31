import { examplePlan } from '../../../../core/src/madePlan/examplePlan'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { PlanContext } from '../../../../core/src/planner/types'
import { t } from '../../text/t'

/** Long enough to see the wait, and to try Stop. */
const EXAMPLE_MS = 5000

const wait = (milliseconds: number, signal: AbortSignal): Promise<void> => new Promise((resolve, reject) => {
  const stop = (): void => {
    clearTimeout(timer)
    reject(signal.reason as Error)
  }
  const timer = setTimeout(() => {
    signal.removeEventListener('abort', stop)
    resolve()
  }, milliseconds)
  signal.addEventListener('abort', stop, { once: true })
})

/**
 * Have a plan made. Until the server can (WP-56) it's an example, made here, and nothing is sent.
 * @throws When it's stopped with the signal, or no plan came out.
 */
export const askPlanner = async (context: PlanContext, signal: AbortSignal): Promise<Pick<MadePlan, 'plan' | 'isExample'>> => {
  signal.throwIfAborted()
  await wait(EXAMPLE_MS, signal)
  return { plan: examplePlan(context, t('made.exampleSummary')), isExample: true }
}
