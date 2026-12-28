import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { serverAddress } from '../data/account/serverAddress'
import UnitSelector from '../components/UnitSelector'
import { t } from '../text/t'
import { tNodes } from '../text/tNodes'
import { useTarget } from './useTarget'

type Step = 'welcome' | 'returning' | 'basics' | 'log' | 'screens' | 'settings'

/** The tour, in order. Each name is also the data-tour of the part it's about; the basics are about no part. */
const TOUR: readonly Step[] = ['basics', 'log', 'screens', 'settings']
/** Room between a part and its light edge, and from there to the box about it. */
const EDGE = 6
const GAP = 16

type IntroProps = {
  /** Finished or skipped. */
  onClose: () => void,
  /** They have a backup to put back. */
  onRestore: () => void
}

/**
 * What a new person needs to start: a first question, the unit, and a tour that darkens the screen and points at one
 * part at a time. Every step can be skipped, with Escape too.
 */
export default function Intro({ onClose, onRestore }: IntroProps): ReactNode {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [step, setStep] = useState<Step>('welcome')
  const target = useTarget(step === 'log' || step === 'screens' || step === 'settings' ? step : undefined)
  const at = TOUR.indexOf(step)
  const next = TOUR[at + 1]

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])
  // A screen reader reads each step, and Tab starts from its top
  useEffect(() => { heading.current?.focus() }, [step])

  const title = (text: string): ReactNode => <h2 id={id} ref={heading} tabIndex={-1} className="text-xl font-semibold outline-none">{text}</h2>
  const steps: Record<Step, () => ReactNode> = {
    welcome: () => <>
      {title(t('intro.welcome.title', { app: t('app.name') }))}
      <p>{t('intro.welcome.text')}</p>
      <button type="button" className="button-main" onClick={() => { setStep('basics') }}>{t('intro.welcome.new')}</button>
      <button type="button" className="button-tint" onClick={() => { setStep('returning') }}>{t('intro.welcome.returning')}</button>
      <p>{tNodes('intro.welcome.privacy', { link: <a href="#privacy" className="link">{t('screens.privacy')}</a> })}</p>
    </>,
    returning: () => <>
      {title(t('intro.returning.title'))}
      <p>{t('intro.returning.text')}</p>
      <button type="button" className="button-main" onClick={onRestore}>{t('intro.returning.restore')}</button>
      <button type="button" className="button-tint" onClick={onClose}>{t('intro.returning.start')}</button>
    </>,
    basics: () => <>
      {title(t('intro.basics.title'))}
      <UnitSelector />
      <p>{t(serverAddress() ? 'intro.basics.withAccount' : 'intro.basics.text')}</p>
    </>,
    log: () => <>
      {title(t('intro.log.title'))}
      <p>{t('intro.log.text')}</p>
    </>,
    screens: () => <>
      {title(t('intro.screens.title'))}
      <p>{t('intro.screens.text')}</p>
    </>,
    settings: () => <>
      {title(t('intro.settings.title'))}
      <p>{t('intro.settings.text')}</p>
    </>
  }

  // The box goes on the side of the part with the most room
  const isHigh = target && target.top + target.height / 2 < window.innerHeight / 2
  const boxPlace = target && (isHigh
    ? { top: target.top + target.height + GAP }
    : { bottom: window.innerHeight - target.top + GAP })

  return <dialog
    ref={dialog}
    aria-labelledby={id}
    onClose={onClose}
    className={`fixed inset-0 m-0 h-full max-h-none w-full max-w-none overflow-y-auto text-inherit backdrop:bg-transparent ${target ? 'bg-transparent' : 'grid place-items-center bg-black/60 p-4'}`}
  >
    {target && <div
      aria-hidden="true"
      data-testid="spotlight"
      className="pointer-events-none absolute rounded-lg outline-3 outline-white shadow-[0_0_0_200vmax_rgb(0_0_0/0.6)]"
      style={{ top: target.top - EDGE, left: target.left - EDGE, width: target.width + EDGE * 2, height: target.height + EDGE * 2 }}
    />}
    <div className={`grid gap-4 rounded-xl border border-rule bg-card p-4 text-foreground ${target ? 'absolute inset-x-4 mx-auto max-w-md' : 'w-full max-w-md'}`} style={boxPlace}>
      {steps[step]()}
      <div className="flex items-center justify-between gap-4">
        <button type="button" className="button-quiet -ms-3" onClick={onClose}>{step === 'settings' || step === 'returning' ? t('intro.close') : t('intro.skip')}</button>
        {at >= 0 && <>
          <span className="text-sm text-muted">{t('intro.position', { at: at + 1, count: TOUR.length })}</span>
          <button type="button" className="button-main" onClick={() => { if (next) setStep(next); else onClose() }}>{next ? t('intro.next') : t('intro.start')}</button>
        </>}
      </div>
    </div>
  </dialog>
}
