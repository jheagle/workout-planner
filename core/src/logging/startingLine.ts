import type { LastSession, LoggedLine } from './types.ts'

/**
 * The numbers the form starts from: today's first line from the last session's first, the second from its second, and
 * so on. After its last line, or with no last session, one more set of the line just logged.
 * @param lastSession - The last session before today.
 * @param today - Today's lines of the same exercise so far.
 * @returns Nothing for an exercise never done before.
 */
export const startingLine = (lastSession: LastSession | undefined, today: readonly LoggedLine[]): LoggedLine | undefined => {
  const justLogged = today.at(-1)
  return lastSession?.lines[today.length] ?? (justLogged ? { ...justLogged, sets: 1 } : lastSession?.lines.at(-1))
}
