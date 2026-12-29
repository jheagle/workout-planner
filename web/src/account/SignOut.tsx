import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import { signOut } from '../data/account/account'
import { serverAddress } from '../data/account/serverAddress'
import { findKeyState } from '../data/key/findKeyState'
import type { KeyServer } from '../data/key/types'
import { isSharedComputer } from '../data/shared/tabKey'
import { deleteAllData } from '../data/store/deleteAllData'
import { ServerRefusal } from '../data/sync/askServer'
import { hasUnsentChanges } from '../data/sync/hasUnsentChanges'
import { hasAccountKey, syncAccount } from '../data/sync/syncAccount'
import { t } from '../text/t'
import { useAsk } from './useAsk'

type SignOutProps = {
  server: KeyServer,
  /** Signed out. The workouts are still here. */
  onSignedOut: () => void,
  /** Signed out, and everything on this device is deleted: load the page again. */
  onRemoved: () => void
}

/**
 * Signing out. When the account's workouts are on this device, it first asks whether they go too: on a computer that others
 * use, the next person could read them. They're only deleted once the server has them all. On one the user already said is
 * shared, it doesn't ask.
 */
export default function SignOut({ server, onSignedOut, onRemoved }: SignOutProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false)
  const { ask, isBusy, problem, setProblem } = useAsk(() => 'account.unreachable')
  const heading = useRef<HTMLHeadingElement>(null)
  // The button that was tapped is gone, and this is what comes next
  useEffect(() => { if (isOpen) heading.current?.focus({ preventScroll: true }) }, [isOpen])

  const hasTheirWorkouts = async (): Promise<boolean> => {
    // With the browser's storage turned off there are none, and signing out has to work
    if (!await hasAccountKey().catch(() => false)) return false
    try {
      return await findKeyState(server) === 'ready'
    } catch (error) {
      // The sign-in ran out, so the server can't tell whose they are
      if (error instanceof ServerRefusal && error.status === 401) return true
      throw error
    }
  }
  const leave = async (): Promise<void> => {
    await signOut()
    onSignedOut()
  }
  /** A set saved a moment ago may not be sent yet. What matters is what the server has after it, however this goes. */
  const sendLast = async (): Promise<void> => { await syncAccount(serverAddress() ?? '', () => undefined).catch(() => undefined) }
  const keepAndLeave = async (): Promise<void> => {
    await sendLast()
    await leave()
  }
  const removeAndLeave = async (): Promise<void> => {
    await sendLast()
    if (await hasUnsentChanges()) {
      setProblem(t('signOut.unsent'))
      return
    }
    await signOut()
    try {
      await deleteAllData()
    } catch {
      setProblem(t('signOut.notRemoved'))
      return
    }
    onRemoved()
  }

  return <>
    {isOpen
      ? <div className="grid gap-3 border-t border-rule pt-3">
        <h3 ref={heading} tabIndex={-1} className="font-semibold outline-none">{t('signOut.title')}</h3>
        <p>{t('signOut.about')}</p>
        <button type="button" className="button-main" aria-disabled={isBusy} onClick={() => { void ask(removeAndLeave) }}>{t('signOut.remove')}</button>
        <p>{t('signOut.keepAbout')}</p>
        <button type="button" className="button-tint" aria-disabled={isBusy} onClick={() => { void ask(keepAndLeave) }}>{t('signOut.keep')}</button>
        <button type="button" className="button-quiet" aria-disabled={isBusy} onClick={() => {
          if (isBusy) return
          setProblem('')
          setIsOpen(false)
        }}>{t('signOut.cancel')}</button>
      </div>
      : <button type="button" className="button-tint" aria-disabled={isBusy} onClick={() => {
        void ask(async () => {
          if (isSharedComputer()) await removeAndLeave()
          else if (await hasTheirWorkouts()) setIsOpen(true)
          else await leave()
        })
      }}>{t('account.signOut')}</button>}
    <p role="alert" className="font-semibold empty:hidden">{problem}</p>
  </>
}
