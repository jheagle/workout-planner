import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import UnitSelector from '../components/UnitSelector'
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
      {title('Welcome to Workout Planner')}
      <p>Log your workouts, and see what to train next. Have you used it before?</p>
      <button type="button" className="font-semibold" onClick={() => { setStep('basics') }}>I'm new: show me around</button>
      <button type="button" onClick={() => { setStep('returning') }}>I've used it before</button>
      <p>Your workouts stay on your phone. <a href="#privacy" className="underline">Privacy and security</a></p>
    </>,
    returning: () => <>
      {title('Welcome back')}
      <p>Your workouts are only on the phone you logged them on. If you saved a backup there, you can put it back here.</p>
      <button type="button" className="font-semibold" onClick={onRestore}>Put back a backup</button>
      <button type="button" onClick={onClose}>Start without one</button>
    </>,
    basics: () => <>
      {title('Before you start')}
      <UnitSelector />
      <p>There's no account. Your workouts stay on this phone, so save a backup now and then.</p>
    </>,
    log: () => <>
      {title('Log as you go')}
      <p>Pick an exercise and press Save after your sets. Next time, the same numbers are filled in for you.</p>
    </>,
    screens: () => <>
      {title('Three screens')}
      <p>Plan has your next workouts, and Progress has your charts. Tap here, or swipe sideways.</p>
    </>,
    settings: () => <>
      {title('Settings')}
      <p>Kilograms or pounds, backups, and this tour again.</p>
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
    <div className={`grid gap-4 rounded-lg bg-white p-4 text-black ${target ? 'absolute inset-x-4 mx-auto max-w-md' : 'w-full max-w-md'}`} style={boxPlace}>
      {steps[step]()}
      <div className="flex items-center justify-between gap-4">
        <button type="button" className="border-transparent underline" onClick={onClose}>{step === 'settings' || step === 'returning' ? 'Close' : 'Skip'}</button>
        {at >= 0 && <>
          <span>{at + 1} of {TOUR.length}</span>
          <button type="button" className="font-semibold" onClick={() => { if (next) setStep(next); else onClose() }}>{next ? 'Next' : 'Start logging'}</button>
        </>}
      </div>
    </div>
  </dialog>
}
