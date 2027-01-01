import { parseDate } from '../../../../core/src/dates/parseDate'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import { goalAdvice } from '../../../../core/src/planner/goalAdvice'
import { askPlanner } from './askPlanner'
import { Paused } from './Paused'
import { PlannerProblem } from './PlannerProblem'
import { readPlanContext } from './readPlanContext'
import { saveMadePlan } from './saveMadePlan'
import { saveWaitingPlan } from './waitingPlan'
import type { WaitingPlan } from './waitingPlan'

const isPaused = (signal: AbortSignal): boolean => signal.reason instanceof Paused

/**
 * Have a plan made and keep it on this device.
 * @param asked - What it's made with.
 * @param signal - Stops it. With Paused as the reason, the server goes on.
 * @param id - The one that was asked for already, to go on with.
 * @throws When it's stopped, or no plan came out.
 */
export const askAndKeepPlan = async (asked: Omit<WaitingPlan, 'id'>, signal: AbortSignal, id?: string): Promise<MadePlan> => {
  const { madeFrom, startDate, isOwnDecision } = asked
  const today = parseDate(asked.today)
  const changes = startDate ? { startDate } : {}
  const wanted = today && await readPlanContext(today, changes)
  if (!wanted) throw new Error('An answer is missing')
  const weight = isOwnDecision ? goalAdvice(wanted)?.weight : undefined
  const context = weight ? await readPlanContext(today, { ...changes, weight }) ?? wanted : wanted
  try {
    const made = await askPlanner(context, signal, { id, onStarted: started => { saveWaitingPlan({ ...asked, id: started }) } })
    // The server has let go of it by now, so one that came in while they left is kept
    if (signal.aborted && !isPaused(signal)) signal.throwIfAborted()
    const { goal: { exerciseId, weight: upTo, reps, weeks }, schedule } = context
    const madePlan: MadePlan = {
      ...made,
      goal: { exerciseId, weight: upTo, reps, weeks },
      schedule: schedule.map(({ week, startDate: first, kind }) => ({ week, startDate: first, kind })),
      made: asked.today,
      madeFrom
    }
    await saveMadePlan(madePlan)
    saveWaitingPlan(undefined)
    return madePlan
  } catch (error) {
    const isStillComing = isPaused(signal) || (error instanceof PlannerProblem && ['offline', 'signIn'].includes(error.reason))
    if (!isStillComing) saveWaitingPlan(undefined)
    throw error
  }
}
