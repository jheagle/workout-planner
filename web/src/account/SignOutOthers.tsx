import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { signOutOthers } from '../data/account/account'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { t } from '../text/t'
import { useAsk } from './useAsk'

const problemOf = (error: unknown): TextKey => error instanceof ServerRefusal && error.status === 401 ? 'key.signInAgain' : 'account.unreachable'

/** For a lost phone: sign out every device but this one. First a button, then what it does and doesn't do, and a second one. */
export default function SignOutOthers(): ReactNode {
  const [isOpen, setIsOpen] = useState(false)
  const [isDone, setIsDone] = useState(false)
  const { ask, isBusy, problem, setProblem } = useAsk(problemOf)
  const heading = useRef<HTMLHeadingElement>(null)
  // The button that was tapped is gone, and this is what comes next
  useEffect(() => { if (isOpen) heading.current?.focus({ preventScroll: true }) }, [isOpen])

  const toggle = (open: boolean): void => {
    setIsOpen(open)
    setIsDone(false)
    setProblem('')
  }
  return <>
    {isOpen
      ? <div className="grid gap-3 border-t border-rule pt-3">
        <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">{t('others.title')}</h3>
        <p>{t('others.about')}</p>
        <p>{t('others.passkey')}</p>
        <button type="button" className="button-main" aria-disabled={isBusy} onClick={() => {
          void ask(async () => { await signOutOthers(); toggle(false); setIsDone(true) })
        }}>{t('others.confirm')}</button>
        <button type="button" className="button-quiet" aria-disabled={isBusy} onClick={() => { if (!isBusy) toggle(false) }}>{t('others.cancel')}</button>
      </div>
      : <button type="button" className="button-quiet" onClick={() => { toggle(true) }}>{t('others.open')}</button>}
    <p role="status" className="empty:hidden">{isDone && t('others.done')}</p>
    <p role="alert" className="font-semibold empty:hidden">{problem}</p>
  </>
}
