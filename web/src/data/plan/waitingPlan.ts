import type { DateString } from '../../../../core/src/dates/types'
import { isRecord } from '../isRecord'

const KEY = 'workoutPlanner.waitingPlan'
/** The server keeps a plan for an hour once it's made, and making it can take a while too. */
const LASTS = 2 * 60 * 60_000

/** A plan the server is making, and what it was asked with: it's checked the same way when the app was closed in between. */
export type WaitingPlan = {
  /** The server's id for it. */
  id: string,
  /** The fingerprint of what it's made from (planFingerprint). */
  madeFrom: string,
  /** The day it was asked for. */
  today: DateString,
  /** Only a day they picked. */
  startDate?: DateString | undefined,
  /** It may work up to less than their goal. The weight isn't kept here, since this isn't encrypted. */
  isOwnDecision: boolean
}

const isWaitingPlan = (value: unknown): value is WaitingPlan & { asked: number } => isRecord(value) &&
  [value.id, value.madeFrom, value.today].every(text => typeof text === 'string') && typeof value.asked === 'number'

/** The plan that was asked for and isn't here yet, or undefined. */
export const readWaitingPlan = (): WaitingPlan | undefined => {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? 'null')
    if (!isWaitingPlan(stored) || Math.abs(Date.now() - stored.asked) > LASTS) return undefined
    const { id, madeFrom, today, startDate, isOwnDecision } = stored
    return { id, madeFrom, today, startDate, isOwnDecision }
  } catch {
    return undefined
  }
}

/** Remember it, or that there's none any more. Without storage, it's lost when the app closes. */
export const saveWaitingPlan = (waiting: WaitingPlan | undefined): void => {
  try {
    if (waiting) window.localStorage.setItem(KEY, JSON.stringify({ ...waiting, asked: Date.now() }))
    else window.localStorage.removeItem(KEY)
  } catch {
    // Storage is turned off
  }
}
