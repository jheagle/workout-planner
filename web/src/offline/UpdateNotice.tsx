import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { t } from '../text/t'
import { applyUpdate } from './applyUpdate'
import { watchForUpdate } from './watchForUpdate'

/**
 * A notice with a button when a new version of the app is ready. Nothing reloads until it's pressed.
 * @param props.registration - From registerServiceWorker.
 */
export default function UpdateNotice({ registration }: { registration: Promise<ServiceWorkerRegistration | undefined> }): ReactNode {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    let stop: (() => void) | undefined
    let isMounted = true
    void registration.then(found => { if (found && isMounted) stop = watchForUpdate(found, setWaiting) })
    return () => {
      isMounted = false
      stop?.()
    }
  }, [registration])

  // The empty status is always there, so a screen reader reads the notice out when it comes
  return <div role="status">
    {waiting && <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-tint px-4 py-2">
      {t('update.ready')} <button type="button" className="button-main" onClick={() => { applyUpdate(waiting) }}>{t('update.apply')}</button>
    </p>}
  </div>
}
