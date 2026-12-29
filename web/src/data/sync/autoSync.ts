import { isSharedComputer } from '../shared/tabKey'
import { watchSaves } from '../store/watchSaves'
import { ServerRefusal } from './askServer'
import { isWaitingForWifi, readConnection } from './wifiOnly'

/**
 * How syncing is going:
 * - off: this device doesn't have the signed-in account's key.
 * - done, syncing, wifi (it waits for that).
 * - unreachable: it tries again by itself.
 * - signedOut: the server doesn't know this device any more.
 * - failed: something doesn't fit, which trying again may not solve.
 */
export type SyncState = 'off' | 'syncing' | 'done' | 'wifi' | 'unreachable' | 'signedOut' | 'failed'

/** After a save, so a few in a row go together. On a shared computer it's at once: closing the app loses what isn't sent. */
const AFTER_SAVE = 2000
/** Coming back to the app sooner than this after a sync doesn't sync again. */
const FRESH = 30_000
const MINUTE = 60_000
const LONGEST_WAIT = 16

const stateOf = (error: unknown): SyncState => {
  if (error instanceof ServerRefusal) return error.status === 401 ? 'signedOut' : error.status === 429 || error.status >= 500 ? 'unreachable' : 'failed'
  // What fetch throws without a connection
  return error instanceof TypeError ? 'unreachable' : 'failed'
}

type AutoSync = {
  /** Sync now, because the user asked for it: also on mobile data, or after signing in again. */
  run: () => void,
  stop: () => void
}

/**
 * Sync when the app opens or is opened again, after each save, and when the connection comes back.
 * @param isReady - Whether there's an account to sync with.
 * @param sync - Do it. False when it turned out there's nothing to sync with.
 * @param onState - Called each time it changes.
 */
export const autoSync = (isReady: () => Promise<boolean>, sync: () => Promise<boolean>, onState: (state: SyncState) => void): AutoSync => {
  let state: SyncState = 'off'
  let isRunning = false
  /** What was asked for while one was running: whether by the user, or undefined when nothing was. */
  let next: { isAsked: boolean } | undefined
  let isStopped = false
  let failures = 0
  let doneAt = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  const change = (changed: SyncState): void => {
    state = changed
    if (!isStopped) onState(changed)
  }
  const later = (wait: number): void => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      void start()
    }, wait)
  }
  const syncOnce = async (isAsked: boolean): Promise<void> => {
    try {
      if (!await isReady()) { change('off'); return }
      if (!isAsked && isWaitingForWifi()) { change('wifi'); return }
      change('syncing')
      const isDone = await sync()
      failures = 0
      doneAt = Date.now()
      change(isDone ? 'done' : 'off')
    } catch (error) {
      change(stateOf(error))
      if (state === 'unreachable' && !isStopped) later(Math.min(2 ** failures++, LONGEST_WAIT) * MINUTE)
    }
  }
  /** One at a time. What was asked for meanwhile comes right after, since the one that runs may have missed it. */
  const start = async (isAsked = false): Promise<void> => {
    if (isStopped || (state === 'signedOut' && !isAsked)) return
    if (isRunning) {
      next = { isAsked: isAsked || (next?.isAsked ?? false) }
      return
    }
    clearTimeout(timer)
    timer = undefined
    isRunning = true
    await syncOnce(isAsked)
    isRunning = false
    const wanted = next
    next = undefined
    if (wanted) void start(wanted.isAsked)
  }

  const seen = (): void => {
    if (document.visibilityState === 'visible') {
      if (state !== 'done' || Date.now() - doneAt > FRESH) void start()
    } else if (timer !== undefined && state !== 'unreachable') void start() // Before the phone stops the page
  }
  const connected = (): void => { void start() }
  const connection = readConnection()
  const stopWatching = watchSaves(() => { later(isSharedComputer() ? 0 : AFTER_SAVE) })
  document.addEventListener('visibilitychange', seen)
  window.addEventListener('online', connected)
  connection?.addEventListener('change', connected)
  void start()

  return {
    run: () => { void start(true) },
    stop: () => {
      isStopped = true
      clearTimeout(timer)
      stopWatching()
      document.removeEventListener('visibilitychange', seen)
      window.removeEventListener('online', connected)
      connection?.removeEventListener('change', connected)
    }
  }
}
