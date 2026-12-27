import { useEffect } from 'react'
import { readRestScreen } from '../data/rest/restChoices'

/** Long enough after the end to see that it's over. */
const STAYS = 10_000

/**
 * Keeps the phone's screen on during a rest, where the browser can do that and it isn't turned off.
 * @param end - When the rest ends, if there's one.
 */
export const useScreenOn = (end: number | undefined): void => {
  useEffect(() => {
    const until = (end ?? 0) + STAYS
    if (until <= Date.now() || !readRestScreen() || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let isDone = false
    const isOver = (): boolean => isDone
    const keepOn = async (): Promise<void> => {
      if (isOver() || document.hidden || lock?.released === false) return
      try {
        const got = await navigator.wakeLock.request('screen')
        const before = lock
        lock = got
        await before?.release()
        // The rest was skipped while it was asked for
        if (isOver()) await got.release()
      } catch {
        // The phone said no, to save its battery
      }
    }
    const finish = (): void => {
      isDone = true
      void lock?.release().catch(() => undefined)
    }
    // The phone takes it away when the app is hidden
    const askAgain = (): void => { void keepOn() }
    document.addEventListener('visibilitychange', askAgain)
    const timer = window.setTimeout(finish, until - Date.now())
    void keepOn()
    return () => {
      document.removeEventListener('visibilitychange', askAgain)
      window.clearTimeout(timer)
      finish()
    }
  }, [end])
}
