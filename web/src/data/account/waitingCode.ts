import { isRecord } from '../isRecord'

const KEY = 'workoutPlanner.signIn'
/** The server's own limit (sync/src/signIn/limits.ts). */
const LASTS = 15 * 60 * 1000

/** An emailed code this device asked for. */
export type WaitingCode = {
  email: string,
  request: string,
  /** Whether the user said others use this computer. */
  isShared?: boolean
}

/** The code that's still to be typed in: phones often close the app while someone looks at their email. */
export const readWaitingCode = (): WaitingCode | undefined => {
  try {
    const stored: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? 'null')
    if (!isRecord(stored) || typeof stored.email !== 'string' || typeof stored.request !== 'string' || typeof stored.asked !== 'number') return undefined
    return Math.abs(Date.now() - stored.asked) < LASTS ? { email: stored.email, request: stored.request, isShared: stored.isShared === true } : undefined
  } catch {
    return undefined
  }
}

/** Remember it, or that there's none any more. Without storage, it lasts until the app closes. */
export const saveWaitingCode = (waiting: WaitingCode | undefined): void => {
  try {
    if (waiting) window.localStorage.setItem(KEY, JSON.stringify({ ...waiting, asked: Date.now() }))
    else window.localStorage.removeItem(KEY)
  } catch {
    // Storage is turned off
  }
}
