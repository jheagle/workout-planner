const LENGTH_KEY = 'workoutPlanner.restLength'
/** The rests to choose from, in seconds. 0 is no timer. */
export const REST_LENGTHS = [0, 60, 90, 120, 180, 240, 300] as const
const USUAL = 120

/** How long the rest timer runs, in seconds, as chosen on this device. 0 when it's off. */
export const readRestLength = (): number => {
  try {
    const stored = window.localStorage.getItem(LENGTH_KEY)
    return REST_LENGTHS.find(length => String(length) === stored) ?? USUAL
  } catch {
    return USUAL
  }
}

/** Remember how long the rest timer runs. Without storage it goes back to the usual rest. */
export const saveRestLength = (seconds: number): void => {
  try {
    window.localStorage.setItem(LENGTH_KEY, String(seconds))
  } catch {
    // Storage is turned off
  }
}
