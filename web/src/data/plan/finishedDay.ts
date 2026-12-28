import { localDate } from '../../../../core/src/dates/localDate'

const FINISHED_KEY = 'workoutPlanner.finishedDay'

/** The day a workout was last finished, or null when there's none, or when more was logged after it. */
export const readFinishedDay = (): string | null => {
  try {
    return window.localStorage.getItem(FINISHED_KEY)
  } catch {
    return null
  }
}

/** Remember that today's workout is finished, or that it goes on. Without storage, it lasts until the app closes. */
export const saveFinishedDay = (isFinished: boolean): void => {
  try {
    if (isFinished) window.localStorage.setItem(FINISHED_KEY, localDate())
    else window.localStorage.removeItem(FINISHED_KEY)
  } catch {
    // Storage is turned off
  }
}
