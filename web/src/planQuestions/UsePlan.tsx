import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { t } from '../text/t'

type UsePlanProps = {
  /** The last day of the plan they have now, if there is one. */
  plannedUntil: DateString | undefined,
  /** Fails when it can't be saved. */
  onUse: () => Promise<void>,
  onBack: () => void
}

/** The choice at the end of a made plan. It asks first when they already have a plan. */
export default function UsePlan({ plannedUntil, onUse, onBack }: UsePlanProps): ReactNode {
  const question = useRef<HTMLParagraphElement>(null)
  const useButton = useRef<HTMLButtonElement>(null)
  const [isAsking, setIsAsking] = useState(false)
  const [wasAsking, setWasAsking] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [problem, setProblem] = useState('')
  // The button that was pressed is gone each time
  useEffect(() => {
    if (isAsking) question.current?.focus()
    else if (wasAsking) useButton.current?.focus()
  }, [isAsking, wasAsking])

  const save = async (): Promise<void> => {
    if (isSaving) return
    setIsSaving(true)
    setProblem('')
    try {
      await onUse()
    } catch {
      setProblem(t('made.failed'))
      setIsSaving(false)
    }
  }

  return <div className="grid gap-3">
    <p role="alert" className="font-semibold empty:-mt-3">{problem}</p>
    {isAsking && plannedUntil
      ? <>
        <p ref={question} tabIndex={-1} className="font-semibold outline-none">{t('made.replaces', { date: plannedUntil })}</p>
        <button type="button" className="button-main" onClick={() => { void save() }}>{t('made.replace')}</button>
        <button type="button" className="button-tint" onClick={() => {
          setWasAsking(true)
          setIsAsking(false)
        }}>{t('made.keepOld')}</button>
      </>
      : <>
        <button ref={useButton} type="button" className="button-main" onClick={() => {
          if (plannedUntil) setIsAsking(true)
          else void save()
        }}>{t('made.use')}</button>
        <button type="button" className="button-tint" onClick={onBack}>{t('made.notThis')}</button>
      </>}
  </div>
}
