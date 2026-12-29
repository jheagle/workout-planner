import { fromBase64 } from '../sync/fromBase64'

/**
 * On a shared computer, what locks the data key isn't stored next to it (../store/types). It's only in the tabs that have the
 * app open, so what's left on the disk after that can't be read. The functions here share that lock.
 */
export type TabKey = {
  /** The lock's bytes, as base64. */
  bytes: string,
  /** When the user signed in here. */
  since: number
}

/** Also deleted with the app's other names (deleteAllData). */
const KEY = 'workoutPlanner.shared'
/** What a tab says to the others: "who has the key?", the key, or "everything is deleted". */
type Message = 'ask' | 'gone' | TabKey

let held: { key: TabKey, lock: CryptoKey, letGo: () => void } | undefined

/** The lock, for a device that has none stored. */
export const tabLock = (): CryptoKey | undefined => held?.lock

/** Whether the user said others use this computer. */
export const isSharedComputer = (): boolean => held !== undefined

/** Whether it was one the last time, so there may be something left to delete. */
export const wasSharedComputer = (): boolean => {
  try {
    return window.localStorage.getItem(KEY) !== null
  } catch {
    return false
  }
}

/** The key this tab had before the page was loaded again. */
export const readTabKey = (): TabKey | undefined => {
  const [since, bytes] = (window.sessionStorage.getItem(KEY) ?? '').split(' ')
  return since && bytes ? { since: Number(since), bytes } : undefined
}

/**
 * Keep the key in this tab, and give it to other tabs that ask.
 * @throws When the browser's storage is off: loading the page again would lose the workouts.
 */
export const holdTabKey = async (key: TabKey): Promise<void> => {
  const lock = await crypto.subtle.importKey('raw', fromBase64(key.bytes), 'AES-GCM', false, ['wrapKey', 'unwrapKey'])
  window.localStorage.setItem(KEY, 'yes')
  window.sessionStorage.setItem(KEY, `${String(key.since)} ${key.bytes}`)
  held?.letGo()
  const channel = new BroadcastChannel(KEY)
  channel.onmessage = ({ data }: MessageEvent<Message>) => {
    if (data === 'ask') channel.postMessage(key)
    if (data === 'gone') {
      // Only what's this tab's own: the one that deleted everything may be sharing again already
      held?.letGo()
      held = undefined
      window.sessionStorage.removeItem(KEY)
      window.location.reload()
    }
  }
  // Held for as long as this tab is open, however that ends. That's how a new one knows
  const closing = new AbortController()
  void navigator.locks.request(KEY, { mode: 'shared' }, () => new Promise<void>(resolve => {
    closing.signal.addEventListener('abort', () => { resolve() })
  }))
  held = { key, lock, letGo: () => { channel.close(); closing.abort() } }
}

/** This tab is done with it. */
export const forgetTabKey = (): void => {
  held?.letGo()
  held = undefined
  try {
    window.sessionStorage.removeItem(KEY)
    window.localStorage.removeItem(KEY)
  } catch {
    // Storage is turned off, so there's nothing in it
  }
}

/** Everything is deleted: the other tabs still show it, so they load again. */
export const tellTabsGone = (): void => {
  const channel = new BroadcastChannel(KEY)
  channel.postMessage('gone' satisfies Message)
  channel.close()
}

/** Whether another tab has the app open with the key. */
export const hasOtherTab = async (): Promise<boolean> => (await navigator.locks.query()).held?.some(({ name }) => name === KEY) ?? false

/** Ask the other tabs for the key. Undefined when none answers in time. */
export const askOtherTab = (wait = 3000): Promise<TabKey | undefined> => new Promise(resolve => {
  const channel = new BroadcastChannel(KEY)
  const finish = (key?: TabKey): void => {
    clearTimeout(timer)
    channel.close()
    resolve(key)
  }
  const timer = setTimeout(finish, wait)
  channel.onmessage = ({ data }: MessageEvent<Message>) => { if (typeof data === 'object') finish(data) }
  channel.postMessage('ask' satisfies Message)
})
