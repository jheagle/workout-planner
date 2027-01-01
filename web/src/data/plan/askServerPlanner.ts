import { checkPlan } from '../../../../core/src/planner/checks/checkPlan'
import { isPlan } from '../../../../core/src/planner/checks/isPlan'
import type { ProposedPlan } from '../../../../core/src/planner/checks/types'
import { hideNames } from '../../../../core/src/planner/hideNames'
import { planRequest } from '../../../../core/src/planner/planRequest'
import type { PlanContext } from '../../../../core/src/planner/types'
import { ServerRefusal } from '../sync/askServer'
import { Paused } from './Paused'
import { PlannerProblem } from './PlannerProblem'
import { planServer } from './planServer'
import type { PlanState } from './planServer'
import { wait } from './wait'

/** Between two looks at how far it is. */
const LOOK_MS = 3000
/** How long the server may be out of reach before it gives up: a phone loses its connection now and then. */
const AWAY_MS = 5 * 60_000
/** As many problems as the server takes at once (limits.ts in sync/src/planner). */
const MOST_ERRORS = 200

const isAway = (error: unknown): boolean => !(error instanceof ServerRefusal) || error.status >= 500

const problemOf = (error: unknown): unknown => {
  if (isAway(error)) return new PlannerProblem('offline', undefined, { cause: error })
  const { status, until } = error as ServerRefusal
  if (status === 401) return new PlannerProblem('signIn')
  if (status === 409) return new PlannerProblem('busy')
  return status === 429 && until ? new PlannerProblem('later', until) : error
}

type Waiting = {
  /** The one that was asked for already, to go on with. */
  id?: string | undefined,
  /** The server started on it. */
  onStarted?: (id: string) => void
}

/**
 * Have the server's AI planner make a plan. The checks run here, with the whole context, and what's wrong goes back without the
 * names the person typed.
 * @param address - Of the sync server.
 * @param context - Only its allowed fields are sent (planRequest).
 * @param signal - Stops it, on the server too. With Paused as the reason, the server goes on.
 * @param waiting
 * @returns A plan that passed the checks, or null when this server has no planner.
 * @throws {PlannerProblem} When there's something they can do about it. Another error means it didn't work out.
 */
export const askServerPlanner = async (address: string, context: PlanContext, signal: AbortSignal, { id: askedId, onStarted }: Waiting = {}): Promise<ProposedPlan | null> => {
  const server = planServer(address)
  let state: PlanState
  try {
    state = askedId === undefined ? await server.ask(planRequest(context)) : { status: 'working', id: askedId, round: 0 }
  } catch (error) {
    if (error instanceof ServerRefusal && error.status === 404) return null
    throw problemOf(error)
  }
  if (state.status === 'none') throw new Error("The server didn't start on it")
  const { id } = state
  if (askedId === undefined) onStarted?.(id)
  // When this doesn't get there, the server forgets it by itself within the hour
  const forget = (): void => { server.forget(id).catch(() => undefined) }

  let lastHeard = Date.now()
  /** The server's answer, or null when it can't be reached now. */
  const hear = async (asked: Promise<PlanState>): Promise<PlanState | null> => {
    try {
      const heard = await asked
      lastHeard = Date.now()
      return heard
    } catch (error) {
      if (!isAway(error) || Date.now() - lastHeard > AWAY_MS) throw problemOf(error)
      return null
    }
  }

  let isKept = false
  try {
    if (askedId !== undefined) state = await hear(server.look()) ?? state
    for (;;) {
      signal.throwIfAborted()
      // None: the server started again. Another one: it was asked for from another device
      if (state.status === 'none' || state.id !== id) throw new PlannerProblem('gone')
      if (state.status === 'failed') throw state.reason === 'checks' ? new PlannerProblem('checks') : new Error(`No plan: ${state.reason}`)
      if (state.status === 'made') {
        const { plan, round }: Extract<PlanState, { status: 'made' }> = state
        if (isPlan(plan) && !checkPlan(plan, context).length) return plan
        // When this isn't heard, the next look finds the same plan, and it's said again
        state = await hear(server.reject(id, round, checkPlan(plan, hideNames(context)).slice(0, MOST_ERRORS))) ?? state
        signal.throwIfAborted()
      }
      await wait(LOOK_MS, signal)
      state = await hear(server.look()) ?? state
    }
  } catch (error) {
    // They can come back for it: once they open the app again, or are online again
    isKept = error instanceof Paused || (error instanceof PlannerProblem && ['offline', 'signIn'].includes(error.reason))
    throw error
  } finally {
    if (!isKept) forget()
  }
}
