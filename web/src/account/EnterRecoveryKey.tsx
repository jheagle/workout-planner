import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { t } from '../text/t'

/** Asks for the recovery key that was made on another device. */
export default function EnterRecoveryKey({ isBusy, onEnter }: { isBusy: boolean, onEnter: (recoveryKey: string) => void }): ReactNode {
  const id = useId()
  const [typed, setTyped] = useState('')
  return <form className="grid gap-3" onSubmit={event => { event.preventDefault(); onEnter(typed) }}>
    <h3 className="font-semibold">{t('key.enterTitle')}</h3>
    <p id={`${id}-about`}>{t('key.enterAbout')}</p>
    <div>
      <label htmlFor={id} className="field-label">{t('key.title')}</label>
      <textarea
        id={id} required rows={3} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        aria-describedby={`${id}-about`} className="w-full font-mono text-lg" value={typed} onChange={event => { setTyped(event.target.value) }}
      />
    </div>
    <button type="submit" className="button-main" aria-disabled={isBusy}>{t('key.enter')}</button>
  </form>
}
