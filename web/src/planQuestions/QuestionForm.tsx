import type { ReactNode } from 'react'
import { useEffect, useId, useRef, useState } from 'react'
import { QUESTIONS } from '../../../core/src/planAnswers/openQuestion'
import type { Question } from '../../../core/src/planAnswers/openQuestion'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import { t } from '../text/t'
import type { QuestionProps } from './types'

type QuestionFormProps = Pick<QuestionProps, 'onSave' | 'onNext' | 'onBack'> & {
  question: Question,
  /** What's filled in, or what's wrong with it. */
  read: () => { answers: PlanAnswers } | { problem: string },
  children: ReactNode
}

/** One of the questions before a plan, with Back and Next. Both keep what's filled in; Back doesn't mind when it isn't finished. */
export default function QuestionForm({ question, read, onSave, onNext, onBack, children }: QuestionFormProps): ReactNode {
  const id = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const [problem, setProblem] = useState('')
  const [isBusy, setIsBusy] = useState(false)

  // The button that led here is gone. A screen reader reads the question, and Tab goes on from it
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    heading.current?.scrollIntoView({ block: 'start' })
  }, [])

  const leave = async (isNext: boolean): Promise<void> => {
    if (isBusy) return
    const found = read()
    if ('problem' in found) {
      if (isNext) setProblem(found.problem)
      else onBack()
      return
    }
    setProblem('')
    setIsBusy(true)
    try {
      await onSave(found.answers)
    } catch {
      setProblem(t('questions.saveFailed'))
      setIsBusy(false)
      return
    }
    if (isNext) onNext(found.answers)
    else onBack()
  }

  return <form aria-labelledby={id} className="card grid gap-4" onSubmit={event => { event.preventDefault(); void leave(true) }}>
    <div>
      <p className="text-sm text-muted">{t('questions.position', { at: QUESTIONS.indexOf(question) + 1, count: QUESTIONS.length })}</p>
      <h3 id={id} ref={heading} tabIndex={-1} className="scroll-mt-10 text-lg font-semibold outline-none">{t(`questions.${question}.title`)}</h3>
    </div>
    {children}
    <p role="alert" className="font-semibold empty:-mt-4">{problem}</p>
    <div className="flex gap-4">
      <button type="button" className="flex-1" aria-disabled={isBusy} onClick={() => { void leave(false) }}>{t('questions.back')}</button>
      <button type="submit" className="button-main flex-1" aria-disabled={isBusy}>{t('questions.next')}</button>
    </div>
  </form>
}
