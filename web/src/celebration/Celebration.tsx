import type { ReactNode } from 'react'
import { useEffect, useId, useRef } from 'react'
import { t } from '../text/t'
import CelebrationPicture from './CelebrationPicture'

/** Kind words, each for its own number. Not a multiple of the three pictures, so the pairs change too. */
const WORDS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'] as const

type CelebrationProps = {
  /** From nextCelebration: picks the picture and the words. */
  number: number,
  /** How many exercises were done today. */
  exercises: number,
  /** How many sets were done today. */
  sets: number,
  /** Something to ask about the workout. */
  children?: ReactNode,
  onClose: () => void,
  /** Go back to the planned workout, to do more than it said. Without it, there's no button for that. */
  onMore?: (() => void) | undefined
}

/** A finished workout: a picture that moves for a moment, a few kind words that change each time, and what was done. */
export default function Celebration({ number, exercises, sets, children, onClose, onMore }: CelebrationProps): ReactNode {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const words = WORDS[number % WORDS.length] ?? WORDS[0]

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal() }, [])

  return <dialog
    ref={dialog}
    aria-labelledby={id}
    onClose={onClose}
    className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-rule bg-card p-6 text-foreground shadow-xl backdrop:bg-black/60 motion-safe:animate-drop-in"
  >
    <div className="grid gap-4 text-center">
      <CelebrationPicture number={number} />
      <h2 id={id} className="text-2xl font-semibold">{t(`celebrate.${words}.title`)}</h2>
      <p>{t(`celebrate.${words}.text`)}</p>
      <p className="text-sm text-muted">{t('celebrate.today', {
        exercises: t('plan.exerciseCount', { count: exercises }),
        sets: t('plan.setCount', { count: sets })
      })}</p>
      {children}
      <div className="grid gap-1">
        <button type="button" className="button-main" onClick={onClose}>{t('celebrate.close')}</button>
        {onMore && <button type="button" className="button-quiet" onClick={onMore}>{t('celebrate.more')}</button>}
      </div>
    </div>
  </dialog>
}
