const COUNT_KEY = 'workoutPlanner.celebrations'

/**
 * Counts the celebrations on this phone, so each one can differ from the one before.
 * @returns The number of this one, from 0. Without storage, it's a random one.
 */
export const nextCelebration = (): number => {
  try {
    const stored = Number(window.localStorage.getItem(COUNT_KEY))
    const count = Number.isSafeInteger(stored) && stored > 0 ? stored : 0
    window.localStorage.setItem(COUNT_KEY, String(count + 1))
    return count
  } catch {
    return Math.floor(Math.random() * 100)
  }
}
