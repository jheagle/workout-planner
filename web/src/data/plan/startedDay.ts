import { localDate } from '../../../../core/src/dates/localDate'
import type { DateString } from '../../../../core/src/dates/types'

const STARTED_KEY = 'workoutPlanner.startedDay'
const DATES = /^\d{4}-\d{2}-\d{2} \d{4}-\d{2}-\d{2}$/

/** The planned day that was started today, so closing the app halfway doesn't lose it. Undefined when there's none. */
export const readStartedDay = (): DateString | undefined => {
  try {
    const stored = window.localStorage.getItem(STARTED_KEY)
    if (!stored || !DATES.test(stored)) return undefined
    const [startedOn, plannedFor] = stored.split(' ') as [DateString, DateString]
    return startedOn === localDate() ? plannedFor : undefined
  } catch {
    return undefined
  }
}

/** Remember which planned day was started today, or that there's none. Without storage, it lasts until the app closes. */
export const saveStartedDay = (plannedFor: DateString | undefined): void => {
  try {
    if (plannedFor) window.localStorage.setItem(STARTED_KEY, `${localDate()} ${plannedFor}`)
    else window.localStorage.removeItem(STARTED_KEY)
  } catch {
    // Storage is turned off
  }
}
