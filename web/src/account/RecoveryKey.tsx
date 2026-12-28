import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { findKeyState } from '../data/key/findKeyState'
import { joinAccount } from '../data/key/joinAccount'
import { keepRecoveryKey } from '../data/key/keepRecoveryKey'
import type { KeyServer, KeyState } from '../data/key/types'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { t } from '../text/t'
import EnterRecoveryKey from './EnterRecoveryKey'
import NewRecoveryKey from './NewRecoveryKey'
import { useAsk } from './useAsk'

const problemOf = (error: unknown): TextKey => {
  if (error instanceof ServerRefusal) return error.status === 401 ? 'key.signInAgain' : 'account.unreachable'
  // What fetch throws without a connection
  return error instanceof TypeError ? 'account.unreachable' : 'key.failed'
}

/**
 * What a signed-in device still has to do before its data can go to the account: make a recovery key, or enter the one
 * from another device.
 * @param props.server - Where the locked key is kept. Keep it the same object: a new one asks again.
 * @param props.onReady - Called when this device just got the account's key.
 */
export default function RecoveryKey({ server, onReady }: { server: KeyServer, onReady?: () => void }): ReactNode {
  const [state, setState] = useState<KeyState>()
  const [tries, setTries] = useState(0)
  const { ask, isBusy, problem, setProblem } = useAsk(problemOf)

  useEffect(() => {
    let isMounted = true
    findKeyState(server).then(
      found => { if (isMounted) { setProblem(''); setState(found) } },
      (error: unknown) => { if (isMounted) setProblem(t(problemOf(error))) })
    return () => { isMounted = false }
  }, [server, tries, setProblem])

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
  const join = async (recoveryKey: string): Promise<void> => {
    if (!await joinAccount(recoveryKey, server)) {
      setProblem(t('key.wrong'))
      return
    }
    setState('ready')
    onReady?.()
  }

  const content = (): ReactNode => {
    switch (state) {
      case undefined: return problem && <button type="button" className="button-tint" onClick={() => { setProblem(''); setTries(count => count + 1) }}>{t('account.tryAgain')}</button>
      case 'new': return <NewRecoveryKey isBusy={isBusy} onSaved={recoveryKey => { void ask(() => keep(recoveryKey)) }} onProblem={setProblem} />
      case 'locked': return <EnterRecoveryKey isBusy={isBusy} onEnter={recoveryKey => { void ask(() => join(recoveryKey)) }} />
      case 'other': return <p>{t('key.other')}</p>
      case 'ready': return null
    }
  }
  return <div className="grid gap-3 empty:hidden">
    {content()}
    <p role="status" className="empty:hidden">{state === 'ready' && t('key.ready')}</p>
    <p role="alert" className="font-semibold empty:hidden">{problem}</p>
  </div>
}
