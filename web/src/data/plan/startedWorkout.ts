import { localDate } from '../../../../core/src/dates/localDate'
import type { DateString } from '../../../../core/src/dates/types'

/** The workout being done: a day of the plan, or a past day that's done again. */
export type StartedWorkout = { from: 'plan' | 'past', date: DateString }

const STARTED_KEY = 'workoutPlanner.startedDay'
/** The day it was started, and the day it's from; "again" when that's a past one. */
const STORED = /^(\d{4}-\d{2}-\d{2}) (again )?(\d{4}-\d{2}-\d{2})$/

/** The workout that was started today, so closing the app halfway doesn't lose it. Undefined when there's none. */
export const readStartedWorkout = (): StartedWorkout | undefined => {
  try {
    const [, startedOn, again, date] = STORED.exec(window.localStorage.getItem(STARTED_KEY) ?? '') ?? []
    return date && startedOn === localDate() ? { from: again ? 'past' : 'plan', date: date as DateString } : undefined
  } catch {
    return undefined
  }
}

/** Remember which workout was started today, or that there's none. Without storage, it lasts until the app closes. */
export const saveStartedWorkout = (started: StartedWorkout | undefined): void => {
  try {
    if (started) window.localStorage.setItem(STARTED_KEY, `${localDate()} ${started.from === 'past' ? 'again ' : ''}${started.date}`)
    else window.localStorage.removeItem(STARTED_KEY)
  } catch {
    // Storage is turned off
  }
}
