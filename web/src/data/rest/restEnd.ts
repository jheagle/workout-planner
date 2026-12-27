const END_KEY = 'workoutPlanner.restEnd'
/** Longer than anyone rests: the phone's clock was changed. */
const TOO_FAR = 60 * 60 * 1000

/** When the rest that's running ends (or ended), so closing the app doesn't lose it. Undefined when there's none. */
export const readRestEnd = (): number | undefined => {
  try {
    const end = Number(window.localStorage.getItem(END_KEY) ?? NaN)
    return Math.abs(end - Date.now()) < TOO_FAR ? end : undefined
  } catch {
    return undefined
  }
}

/** Remember when the rest ends, or that there's none. Without storage, it lasts until the app closes. */
export const saveRestEnd = (end: number | undefined): void => {
  try {
    if (end === undefined) window.localStorage.removeItem(END_KEY)
    else window.localStorage.setItem(END_KEY, String(end))
  } catch {
    // Storage is turned off
  }
}
