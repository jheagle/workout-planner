import type { ReactNode } from 'react'
import { useEffect, useId, useState } from 'react'
import { SHORTEST } from '../data/key/passphrase'
import { setPassphrase } from '../data/key/setPassphrase'
import type { PassphraseServer } from '../data/key/types'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { t } from '../text/t'
import PassphraseField from './PassphraseField'
import { useAsk } from './useAsk'

const problemOf = (error: unknown): TextKey => {
  if (error instanceof ServerRefusal) return error.status === 401 ? 'key.signInAgain' : 'account.unreachable'
  // What fetch throws without a connection
  return error instanceof TypeError ? 'account.unreachable' : 'key.failed'
}

/**
 * The account's passphrase, for someone whose passkeys can't open the workouts on a new device: set, change or remove it.
 * @param props.server - Where the key locked with it is kept. Keep it the same object: a new one asks again.
 * @param props.isOffered - Whether to offer one. An account that has one always shows it.
 */
export default function Passphrase({ server, isOffered }: { server: PassphraseServer, isOffered: boolean }): ReactNode {
  const id = useId()
  /** Whether the account has one; undefined when it's not known. */
  const [isSet, setIsSet] = useState<boolean>()
  const [isOpen, setIsOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [done, setDone] = useState<TextKey>()
  const { ask, isBusy, problem, setProblem } = useAsk(problemOf)

  useEffect(() => {
    let isMounted = true
    // The recovery key's part of the card says it when the server can't be reached
    server.find().then(({ lock }) => { if (isMounted) setIsSet(lock !== null) }, () => undefined)
    return () => { isMounted = false }
  }, [server])

  if (isSet === undefined || !(isSet || isOffered || done)) return null
  const toggle = (open: boolean): void => {
    setIsOpen(open)
    setTyped('')
    setProblem('')
    setDone(undefined)
  }
  const save = (): void => {
    void ask(async () => {
      if (!await setPassphrase(typed, server)) {
        setProblem(t('passphrase.short', { count: SHORTEST }))
        return
      }
      toggle(false)
      setIsSet(true)
      setDone('passphrase.saved')
    })
  }
  const remove = (): void => {
    setDone(undefined)
    void ask(async () => {
      await server.forget()
      setIsSet(false)
      setDone('passphrase.removed')
    })
  }

  return <div className="grid gap-3 border-t border-rule pt-3">
    <h3 className="font-semibold">{t('passphrase.title')}</h3>
    <p>{t(isSet ? 'passphrase.isSet' : 'passphrase.about')}</p>
    {isOpen
      ? <form className="grid gap-3" onSubmit={event => { event.preventDefault(); save() }}>
        <p id={id}>{t('passphrase.rules', { count: SHORTEST })}</p>
        <PassphraseField isNew label={t('passphrase.new')} aboutId={id} value={typed} onChange={setTyped} />
        <button type="submit" className="button-main" aria-disabled={isBusy}>{t('passphrase.save')}</button>
        <button type="button" className="button-quiet" aria-disabled={isBusy} onClick={() => { if (!isBusy) toggle(false) }}>{t('passphrase.cancel')}</button>
      </form>
      : <div className="flex flex-wrap gap-2">
        <button type="button" className="button-tint" aria-disabled={isBusy} onClick={() => { if (!isBusy) toggle(true) }}>{t(isSet ? 'passphrase.change' : 'passphrase.set')}</button>
        {isSet && <button type="button" className="button-quiet" aria-disabled={isBusy} onClick={remove}>{t('passphrase.remove')}</button>}
      </div>}
    <p role="status" className="empty:hidden">{isBusy ? t('passphrase.busy') : done && t(done)}</p>
    <p role="alert" className="font-semibold empty:hidden">{problem}</p>
  </div>
}
