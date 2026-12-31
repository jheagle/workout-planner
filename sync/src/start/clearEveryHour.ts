import type { Pool } from 'pg'
import { clearOldSignIns } from '../signIn/clearOldSignIns.ts'

const HOUR = 60 * 60_000

/**
 * Remove old sign-ins now, and again each hour. When it fails, the next hour tries again: signing in doesn't need it.
 * @param pool - Connections as a member of sync_app.
 * @returns Stops it.
 */
export const clearEveryHour = (pool: Pool): (() => void) => {
  const clear = (): void => {
    clearOldSignIns(pool).catch((error: unknown) => {
      console.error(`Couldn't remove old sign-ins: ${error instanceof Error && 'code' in error ? String(error.code) : 'unknown'}`)
    })
  }
  clear()
  const timer = setInterval(clear, HOUR)
  return () => { clearInterval(timer) }
}
