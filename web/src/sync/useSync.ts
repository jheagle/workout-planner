import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { serverAddress } from '../data/account/serverAddress'
import type { SyncState } from '../data/sync/autoSync'
import { autoSync } from '../data/sync/autoSync'
import { hasAccountKey, syncAccount } from '../data/sync/syncAccount'
import { useClosingWarning } from './useClosingWarning'

export type Sync = {
  state: SyncState,
  /** When it was last done, since the app was opened. */
  doneAt: Date | undefined,
  /** Sync now, whatever the settings say. */
  run: () => void
}

/**
 * Keep this device in step with its account while the app is open. In a build without a server it does nothing.
 * @param onNews - Called when something came from another device.
 */
export const useSync = (onNews: () => void): Sync => {
  const [state, setState] = useState<SyncState>('off')
  const [doneAt, setDoneAt] = useState<Date>()
  const syncing = useRef<ReturnType<typeof autoSync>>(undefined)
  const tellNews = useEffectEvent(onNews)
  useEffect(() => {
    const address = serverAddress()
    if (!address) return
    const started = autoSync(hasAccountKey, () => syncAccount(address, () => { tellNews() }), next => {
      setState(next)
      if (next === 'done') setDoneAt(new Date())
    })
    syncing.current = started
    return () => { started.stop() }
  }, [])
  useClosingWarning(state)
  return { state, doneAt, run: () => { syncing.current?.run() } }
}
