import { userStore } from '../data/store/userStore'

const INTRO_KEY = 'workoutPlanner.introSeen'

/** Remember that the intro was finished or skipped. Without storage, it may show once more. */
export const saveIntroSeen = (): void => {
  try {
    window.localStorage.setItem(INTRO_KEY, 'yes')
  } catch {
    // Storage is turned off
  }
}

/** Whether to show the intro by itself: never seen here, and nothing logged on this device yet. */
export const isIntroDue = async (): Promise<boolean> => {
  try {
    return window.localStorage.getItem(INTRO_KEY) === null && (await userStore()).read('workouts').length === 0
  } catch {
    return false
  }
}
