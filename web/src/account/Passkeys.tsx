import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import { findKeyState } from '../data/key/findKeyState'
import type { KeyServer, PassphraseServer } from '../data/key/types'
import { addPasskey } from '../data/passkey/addPasskey'
import { canUsePasskeys } from '../data/passkey/canUsePasskeys'
import type { Passkey, PasskeyServer } from '../data/passkey/types'
import { ServerRefusal } from '../data/sync/askServer'
import type { TextKey } from '../text/catalog'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'
import { passkeyProblem } from './passkeyProblem'
import Passphrase from './Passphrase'
import { useAsk } from './useAsk'

const days = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'medium' })

// Here a 401 is about the sign-in, not about a passkey
const problemOf = (error: unknown): TextKey => error instanceof ServerRefusal && error.status === 401 ? 'key.signInAgain' : passkeyProblem(error)

/**
 * The account's passkeys: add one, or remove one. Then a passphrase, for when they can't open the workouts. It shows once this device has the account's key, since a new passkey
 * locks that.
 * @param props.server - Where they're kept. Keep it, `keys` and `passphrases` the same objects: new ones ask again.
 */
export default function Passkeys({ email, server, keys, passphrases }: { email: string, server: PasskeyServer, keys: KeyServer, passphrases: PassphraseServer }): ReactNode {
  const [passkeys, setPasskeys] = useState<Passkey[]>()
  const [done, setDone] = useState<TextKey>()
  const { ask, isBusy, problem } = useAsk(problemOf)

  useEffect(() => {
    let isMounted = true
    const load = async (): Promise<void> => {
      if (await findKeyState(keys) !== 'ready') return
      const found = await server.list()
      if (isMounted) setPasskeys(found)
    }
    // The recovery key's part of the card says it when the server can't be reached
    load().catch(() => undefined)
    return () => { isMounted = false }
  }, [server, keys])

  if (!passkeys) return null
  const change = (task: () => Promise<TextKey>): void => {
    setDone(undefined)
    void ask(async () => {
      const text = await task()
      setPasskeys(await server.list())
      setDone(text)
    })
  }
  // One that opens them on the phone doesn't help on a laptop that has another
  const areAllUnlocking = passkeys.length > 0 && passkeys.every(({ canUnlock }) => canUnlock)
  return <><div className="grid gap-3 border-t border-rule pt-3">
    <h3 className="font-semibold">{t('passkey.title')}</h3>
    <p>{t('passkey.about')}</p>
    {passkeys.length > 0 && <ul className="grid gap-2">
      {passkeys.map(({ id, canUnlock, createdAt, lastUsed }) => {
        const added = t('passkey.added', { day: days.format(createdAt) })
        return <li key={id} className="flex items-center justify-between gap-3">
          <span>
            {added}
            <span className="block text-sm text-muted">{lastUsed ? t('passkey.used', { day: days.format(lastUsed) }) : t('passkey.unused')}</span>
            {!canUnlock && <span className="block text-sm text-muted">{t('passkey.signsInOnly')}</span>}
          </span>
          <button type="button" className="button-quiet" aria-label={t('passkey.removeThis', { passkey: added })} aria-disabled={isBusy} onClick={() => {
            change(async () => { await server.remove(id); return 'passkey.removed' })
          }}>{t('passkey.remove')}</button>
        </li>
      })}
    </ul>}
    {canUsePasskeys() && <button type="button" className="button-tint" aria-disabled={isBusy} onClick={() => {
      change(async () => await addPasskey(email, server, keys) ? 'passkey.ready' : 'passkey.readySignIn')
    }}>{t('passkey.add')}</button>}
    <p role="status" className="empty:hidden">{done && t(done)}</p>
    <p role="alert" className="font-semibold empty:hidden">{problem}</p>
  </div>
  <Passphrase server={passphrases} isOffered={!canUsePasskeys() || !areAllUnlocking} /></>
}
