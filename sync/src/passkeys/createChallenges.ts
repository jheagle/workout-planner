import { randomBytes } from 'node:crypto'
import { Refused } from '../http/Refused.ts'
import { limits } from './limits.ts'

export type Challenges = {
  /** A new one, for a passkey to sign. */
  give: () => string,
  /** Whether it's one of ours that wasn't used yet and isn't too old. It works once. */
  use: (challenge: string) => boolean
}

/**
 * The challenges that passkeys have to sign, so an old answer can't be sent again. In memory only: after a restart, someone
 * who was just signing in has to tap again.
 * @param now - The clock, in milliseconds.
 */
export const createChallenges = (now: () => number = Date.now): Challenges => {
  // When each one ends. The oldest come first
  const waiting = new Map<string, number>()
  const forgetOld = (): void => {
    for (const [challenge, end] of waiting) {
      if (end > now()) return
      waiting.delete(challenge)
    }
  }
  return {
    give: () => {
      forgetOld()
      if (waiting.size >= limits.waiting) throw new Refused(429, 'Too many tries. Wait a while and try again')
      const challenge = randomBytes(32).toString('base64url')
      waiting.set(challenge, now() + limits.minutes * 60_000)
      return challenge
    },
    use: challenge => {
      forgetOld()
      return waiting.delete(challenge)
    }
  }
}
