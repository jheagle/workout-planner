import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { findKeyState } from '../data/key/findKeyState'
import { joinAccount } from '../data/key/joinAccount'
import { joinWithPassphrase } from '../data/key/joinWithPassphrase'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import type { KeyServer, KeyState, PassphraseServer } from '../data/key/types'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { t } from '../text/t'
import EnterPassphrase from './EnterPassphrase'
import EnterRecoveryKey from './EnterRecoveryKey'
import NewRecoveryKey from './NewRecoveryKey'
import OtherAccount from './OtherAccount'
import { useAsk } from './useAsk'

const problemOf = (error: unknown): TextKey => {
  if (error instanceof ServerRefusal) return error.status === 401 ? 'key.signInAgain' : 'account.unreachable'
  // What fetch throws without a connection
  return error instanceof TypeError ? 'account.unreachable' : 'key.failed'
}

/**
 * What a signed-in device still has to do before its data can go to the account: make a recovery key, or enter the one
 * from another device, or its passphrase.
 * @param props.email - The account's, for password managers.
 * @param props.server - Where the locked key is kept. Keep it and `passphrases` the same objects: new ones ask again.
 * @param props.passphrases - Where the one locked with a passphrase is.
 * @param props.onReady - Called when this device just got the account's key.
 * @param props.onRemoved - Called when another account's workouts were deleted from here: load the page again.
 */
export default function RecoveryKey({ email, server, passphrases, onReady, onRemoved }: { email: string, server: KeyServer, passphrases: PassphraseServer, onReady?: () => void, onRemoved: () => void }): ReactNode {
  const [state, setState] = useState<KeyState>()
  /** Whether the account has a passphrase, and whether to ask for that. */
  const [hasPassphrase, setHasPassphrase] = useState(false)
  const [usesPassphrase, setUsesPassphrase] = useState(false)
  const [tries, setTries] = useState(0)
  const { ask, isBusy, problem, setProblem } = useAsk(problemOf)

  useEffect(() => {
    let isMounted = true
    const look = async (): Promise<void> => {
      const found = await findKeyState(server)
      // Without an answer about that, the recovery key still works
      const has = found === 'locked' && await passphrases.find().then(({ lock }) => lock !== null, () => false)
      if (!isMounted) return
      setProblem('')
      setHasPassphrase(has)
      setUsesPassphrase(has)
      setState(found)
    }
    look().catch(
      (error: unknown) => { if (isMounted) setProblem(t(problemOf(error))) })
    return () => { isMounted = false }
  }, [server, passphrases, tries, setProblem])

  const keep = async (recoveryKey: string): Promise<void> => {
    try {
      await keepRecoveryKey(recoveryKey, server)
    } catch (error) {
      if (!(error instanceof ServerRefusal) || error.status !== 409) throw error
      // The account has a key: this one, when an answer got lost on the way, or else another device was first
      if (!await joinAccount(recoveryKey, server)) {
        setState('locked')
        setProblem(t('key.otherFirst'))
        return
      }
    }
    setState('ready')
    onReady?.()
  }
  const join = async (typed: string): Promise<void> => {
    if (!await (usesPassphrase ? joinWithPassphrase(typed, passphrases) : joinAccount(typed, server))) {
      setProblem(t(usesPassphrase ? 'passphrase.wrong' : 'key.wrong'))
      return
    }
    setState('ready')
    onReady?.()
  }

  const switchTo = (passphrase: boolean): void => {
    setProblem('')
    setUsesPassphrase(passphrase)
  }

  const content = (): ReactNode => {
    switch (state) {
      case undefined: return problem && <button type="button" className="button-tint" onClick={() => { setProblem(''); setTries(count => count + 1) }}>{t('account.tryAgain')}</button>
      case 'new': return <NewRecoveryKey isBusy={isBusy} onSaved={recoveryKey => { void ask(() => keep(recoveryKey)) }} onProblem={setProblem} />
      case 'locked': return usesPassphrase
        ? <EnterPassphrase email={email} isBusy={isBusy} onEnter={typed => { void ask(() => join(typed)) }} onRecoveryKey={() => { switchTo(false) }} />
        : <>
          <EnterRecoveryKey isBusy={isBusy} onEnter={recoveryKey => { void ask(() => join(recoveryKey)) }} />
          {hasPassphrase && <button type="button" className="button-quiet" onClick={() => { switchTo(true) }}>{t('passphrase.usePassphrase')}</button>}
        </>
      case 'other': return <OtherAccount onRemoved={onRemoved} />
      case 'ready': return null
    }
  }
  return <div className="grid gap-3 empty:hidden">
    {content()}
    <p role="status" className="empty:hidden">{state === 'ready' ? t('key.ready') : usesPassphrase && isBusy && t('passphrase.busy')}</p>
    <p role="alert" className="font-semibold empty:hidden">{problem}</p>
  </div>
}
