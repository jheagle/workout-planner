import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { t } from '../text/t'
import PassphraseField from './PassphraseField'

/** Asks for the passphrase that was set on another device, or lets the user take the recovery key instead. */
export default function EnterPassphrase({ email, isBusy, onEnter, onRecoveryKey }: {
  email: string,
  isBusy: boolean,
  onEnter: (passphrase: string) => void,
  onRecoveryKey: () => void
}): ReactNode {
  const id = useId()
  const [typed, setTyped] = useState('')
  return <form className="grid gap-3" onSubmit={event => { event.preventDefault(); onEnter(typed) }}>
    <h3 className="font-semibold">{t('passphrase.enterTitle')}</h3>
    <p id={id}>{t('passphrase.enterAbout')}</p>
    <PassphraseField email={email} label={t('passphrase.title')} aboutId={id} value={typed} onChange={setTyped} />
    <button type="submit" className="button-main" aria-disabled={isBusy}>{t('key.enter')}</button>
    <button type="button" className="button-quiet" aria-disabled={isBusy} onClick={() => { if (!isBusy) onRecoveryKey() }}>{t('passphrase.useKey')}</button>
  </form>
}
