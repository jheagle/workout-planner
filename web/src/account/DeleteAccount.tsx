import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { t } from '../text/t'

type DeleteAccountProps = {
  isBusy: boolean,
  /** Whether this device has everything from the account. If not, the server may have the only copy of something. */
  isSynced: boolean,
  /** On a shared computer, the workouts here are deleted too. */
  isShared: boolean,
  onDelete: () => void
}

/** Deleting the account: first a button, then what it means and a second one. What's on the devices stays. */
export default function DeleteAccount({ isBusy, isSynced, isShared, onDelete }: DeleteAccountProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  // The button that was tapped is gone, and this is what comes next
  useEffect(() => { if (isOpen) heading.current?.focus({ preventScroll: true }) }, [isOpen])
  if (!isOpen) return <button type="button" className="button-quiet" onClick={() => { setIsOpen(true) }}>{t('account.delete')}</button>
  return <div className="grid gap-3 border-t border-rule pt-3">
    <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">{t('account.deleteTitle')}</h3>
    <p>{t('account.deleteAbout')}</p>
    {isShared && <p className="font-semibold">{t('shared.deleteAccount')}</p>}
    {!isSynced && <p className="font-semibold">{t('account.deleteUnsynced')}</p>}
    <button type="button" className="button-danger bg-danger text-card" aria-disabled={isBusy} onClick={onDelete}>{t('account.deleteConfirm')}</button>
    <button type="button" className="button-quiet" onClick={() => { setIsOpen(false) }}>{t('account.deleteCancel')}</button>
  </div>
}
