import { Refused } from './Refused.ts'

/**
 * Counts how often someone does something, and refuses when it's too often. Kept in memory only, and forgotten when the
 * time is up, for everyone at once.
 * @param most - How often is fine.
 * @param minutes - In how long.
 * @param now - The clock, in milliseconds.
 * @returns Counts one more for a key.
 */
export const rateLimit = (most: number, minutes: number, now: () => number = Date.now): (key: string) => void => {
  const counts = new Map<string, number>()
  let end = 0
  return key => {
    if (now() >= end) {
      counts.clear()
      end = now() + minutes * 60_000
    }
    const count = (counts.get(key) ?? 0) + 1
    if (count > most) throw new Refused(429, 'Too many tries. Wait a while and try again')
    counts.set(key, count)
  }
}
