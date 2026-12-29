import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { hasUnsentChanges } from '../data/sync/hasUnsentChanges'
import { t } from '../text/t'
import DeleteDialog from '../yourData/DeleteDialog'

/**
 * The workouts here belong to another account. They never mix with this one, so they have to go before this one can be used.
 * @param props.onRemoved - They're deleted: load the page again.
 */
export default function OtherAccount({ onRemoved }: { onRemoved: () => void }): ReactNode {
  const [isDeleting, setIsDeleting] = useState(false)
  const [isOnlyCopy, setIsOnlyCopy] = useState(false)
  useEffect(() => {
    let isMounted = true
    // When it can't be read, the text below still says to save a backup
    hasUnsentChanges().then(found => { if (isMounted) setIsOnlyCopy(found) }, () => undefined)
    return () => { isMounted = false }
  }, [])
  return <>
    <p>{t('key.other')}</p>
    <p>{t('key.otherLast')}</p>
    {isOnlyCopy && <p className="font-semibold">{t('key.otherUnsent')}</p>}
    <button type="button" className="button-tint" onClick={() => { setIsDeleting(true) }}>{t('key.otherDelete')}</button>
    {isDeleting && <DeleteDialog onClose={() => { setIsDeleting(false) }} onBackup={() => undefined} onDeleted={onRemoved} />}
  </>
}
