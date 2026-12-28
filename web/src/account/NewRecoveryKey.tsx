import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { cleanRecoveryKey } from '../data/key/cleanRecoveryKey'
import { writeRecoveryKey } from '../data/key/writeRecoveryKey'
import { t } from '../text/t'

/** How many characters to type back: the first group, and the last, which is shorter. */
const START = 4
const END = 3

type NewRecoveryKeyProps = {
  isBusy: boolean,
  /** The user has the key somewhere else too: they typed parts of it back. */
  onSaved: (recoveryKey: string) => void,
  /** Something to tell, or nothing any more when it's empty. */
  onProblem: (problem: string) => void
}

/**
 * Shows a new recovery key, once, and then asks for its start and end while it's hidden, to see that it was saved. Nothing
 * is kept until that's right: closing the app before it just gives another key the next time.
 */
export default function NewRecoveryKey({ isBusy, onSaved, onProblem }: NewRecoveryKeyProps): ReactNode {
  const id = useId()
  const [recoveryKey, setRecoveryKey] = useState('')
  const [step, setStep] = useState<'about' | 'show' | 'check'>('about')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [message, setMessage] = useState('')
  const shown = useRef<HTMLParagraphElement>(null)
  const field = useRef<HTMLInputElement>(null)
  // The button that was tapped is gone, and this is what comes next
  useEffect(() => {
    if (step === 'show') shown.current?.focus({ preventScroll: true })
    if (step === 'check') field.current?.focus({ preventScroll: true })
  }, [step])

  const goTo = (next: typeof step): void => {
    onProblem('')
    setMessage('')
    setStep(next)
  }
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(recoveryKey)
      setMessage(t('key.copied'))
    } catch {
      setMessage(t('copy.byHand'))
    }
  }
  const check = (): void => {
    const whole = cleanRecoveryKey(recoveryKey)
    if (cleanRecoveryKey(start) === whole.slice(0, START) && cleanRecoveryKey(end) === whole.slice(-END)) onSaved(recoveryKey)
    else onProblem(t('key.notSame'))
  }

  if (step === 'about') {
    return <>
      <h3 className="font-semibold">{t('key.title')}</h3>
      <p>{t('key.about')}</p>
      <p>{t('key.noReset')}</p>
      <button type="button" className="button-main" onClick={() => {
        void writeRecoveryKey().then(made => { setRecoveryKey(made); goTo('show') })
      }}>{t('key.make')}</button>
    </>
  }
  if (step === 'show') {
    return <>
      <h3 id={`${id}-title`} className="font-semibold">{t('key.yours')}</h3>
      <p ref={shown} tabIndex={-1} aria-labelledby={`${id}-title`} className="select-all rounded-xl bg-tint p-4 font-mono text-lg outline-none" translate="no">{recoveryKey}</p>
      <p>{t('key.save')}</p>
      <button type="button" className="button-tint" onClick={() => { void copy() }}>{t('key.copy')}</button>
      <p role="status" className="empty:hidden">{message}</p>
      <button type="button" className="button-main" onClick={() => { goTo('check') }}>{t('key.saved')}</button>
    </>
  }
  return <form className="grid gap-3" onSubmit={event => { event.preventDefault(); check() }}>
    <h3 className="font-semibold">{t('key.check')}</h3>
    <p id={`${id}-about`}>{t('key.checkAbout')}</p>
    <div>
      <label htmlFor={`${id}-start`} className="field-label">{t('key.start', { count: START })}</label>
      <input
        ref={field} id={`${id}-start`} type="text" required autoComplete="off" autoCapitalize="characters" spellCheck={false}
        aria-describedby={`${id}-about`} className="w-full font-mono text-lg" value={start} onChange={event => { setStart(event.target.value) }}
      />
    </div>
    <div>
      <label htmlFor={`${id}-end`} className="field-label">{t('key.end', { count: END })}</label>
      <input
        id={`${id}-end`} type="text" required autoComplete="off" autoCapitalize="characters" spellCheck={false}
        className="w-full font-mono text-lg" value={end} onChange={event => { setEnd(event.target.value) }}
      />
    </div>
    <button type="submit" className="button-main" aria-disabled={isBusy}>{t('key.finish')}</button>
    <button type="button" className="button-quiet" onClick={() => { goTo('show') }}>{t('key.showAgain')}</button>
  </form>
}
