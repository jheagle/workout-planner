import { useEffect, useRef } from 'react'
import { isSharedComputer } from '../data/shared/tabKey'
import type { SyncState } from '../data/sync/autoSync'
import { hasUnsentChanges } from '../data/sync/hasUnsentChanges'
import { watchSaves } from '../data/store/watchSaves'

/**
 * On a shared computer, closing the app loses what the account doesn't have yet: let the browser ask first.
 * @param state - How syncing is going. Each change of it can mean that something was sent.
 */
export const useClosingWarning = (state: SyncState): void => {
  // The browser doesn't wait for an answer from the store, so it has to be known before
  const isUnsent = useRef(false)
  useEffect(() => watchSaves(() => { isUnsent.current = true }), [])
  useEffect(() => {
    if (isSharedComputer()) hasUnsentChanges().then(found => { isUnsent.current = found }, () => undefined)
  }, [state])
  useEffect(() => {
    const ask = (event: BeforeUnloadEvent): void => { if (isUnsent.current && isSharedComputer()) event.preventDefault() }
    window.addEventListener('beforeunload', ask)
    return () => { window.removeEventListener('beforeunload', ask) }
  }, [])
}
