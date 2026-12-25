import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import Icon from '../components/Icon'
import { t } from '../text/t'
import { applyUpdate } from './applyUpdate'
import { watchForUpdate } from './watchForUpdate'

/**
 * A notice over the page when a new version of the app is ready. Nothing reloads until Update is pressed. Later puts it
 * away until the app is opened again.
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
    {waiting && <div className="fixed inset-x-3 top-15 z-10 mx-auto max-w-md rounded-xl border-2 border-accent bg-card p-3 shadow-xl motion-safe:animate-drop-in">
      <p className="flex items-center gap-3 font-semibold">
        <span className="rounded-full bg-tint p-2 text-accent"><Icon name="update" /></span>
        {t('update.ready')}
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <button type="button" className="button-quiet" onClick={() => { setWaiting(null) }}>{t('update.later')}</button>
        <button type="button" className="button-main px-5" onClick={() => { applyUpdate(waiting) }}>{t('update.apply')}</button>
      </div>
    </div>}
  </div>
}
