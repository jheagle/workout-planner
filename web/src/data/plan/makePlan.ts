import { localDate } from '../../../../core/src/dates/localDate'
import type { DateString } from '../../../../core/src/dates/types'
import type { MadePlan } from '../../../../core/src/madePlan/types'
import type { GoalAdvice } from '../../../../core/src/planner/goalAdvice'
import { goalAdvice } from '../../../../core/src/planner/goalAdvice'
import { serverAddress } from '../account/serverAddress'
import { userStore } from '../store/userStore'
import { askPlanner } from './askPlanner'
import { readMadePlan } from './readMadePlan'
import { readPlanContext } from './readPlanContext'
import { readPlanFingerprint } from './readPlanFingerprint'
import { saveMadePlan } from './saveMadePlan'

type Options = {
  today: Date,
  /** Only a day they picked. */
  startDate?: DateString | undefined,
  /** They know the goal is out of reach and go on with it. The plan works up to the heaviest weight that isn't. */
  isOwnDecision: boolean,
  signal: AbortSignal
}

/**
 * Make a plan from the user's answers and log, and keep it until they choose. When nothing changed since the one that's kept,
 * that one is the answer, and nobody is asked.
 * @returns The plan, or what fits better when the goal is out of reach. Then nothing was asked or saved.
 * @throws When it's stopped with the signal, an answer is missing, or no plan came out. Then the one that was kept stays.
 */
export const makePlan = async ({ today, startDate, isOwnDecision, signal }: Options): Promise<{ madePlan: MadePlan } | { advice: GoalAdvice }> => {
  const madeFrom = await readPlanFingerprint(startDate)
  const kept = readMadePlan(await userStore())
  // A server may have a planner by now, so an example isn't the answer there
  if (kept?.madeFrom === madeFrom && !(kept.isExample && serverAddress())) return { madePlan: kept }

  const day = startDate ? { startDate } : {}
  const wanted = await readPlanContext(today, day)
  if (!wanted) throw new Error('An answer is missing')
  const advice = goalAdvice(wanted)
  if (advice && !(isOwnDecision && advice.weight)) return { advice }

  const context = advice?.weight ? await readPlanContext(today, { ...day, weight: advice.weight }) : wanted
  if (!context) throw new Error('An answer is missing')
  const { goal: { exerciseId, weight, reps, weeks }, schedule } = context
  const made = await askPlanner(context, signal)
  signal.throwIfAborted()
  const madePlan: MadePlan = {
    ...made,
    goal: { exerciseId, weight, reps, weeks },
    schedule: schedule.map(({ week, startDate: first, kind }) => ({ week, startDate: first, kind })),
    made: localDate(today),
    madeFrom
  }
  await saveMadePlan(madePlan)
  return { madePlan }
}
