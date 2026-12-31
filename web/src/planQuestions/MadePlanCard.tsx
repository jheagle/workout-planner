import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import type { MadePlan } from '../../../core/src/madePlan/types'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { QuestionData } from '../data/plan/readQuestionData'
import { formatDay } from '../plan/format/formatDay'
import { t } from '../text/t'
import { weightText } from './weightText'

type MadePlanCardProps = {
  madePlan: MadePlan,
  exercises: QuestionData['exercises'],
  /** The goal in their answers. The plan can work up to less. */
  wanted: PlanAnswers['goal'],
  /** It was just made here: the button that led here is gone. */
  isFocused: boolean,
  onBack: () => void
}

/** The plan that waits for their choice. */
export default function MadePlanCard({ madePlan: { plan, goal, schedule, isExample }, exercises, wanted, isFocused, onBack }: MadePlanCardProps): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  // They may be reading something else on this screen by now
  useEffect(() => { if (isFocused) heading.current?.focus({ preventScroll: true }) }, [isFocused])

  const lift = exercises.find(({ _id }) => _id === goal.exerciseId)?.name ?? ''
  const isOnTheWay = wanted?.exerciseId === goal.exerciseId && weightText(wanted.weight) !== weightText(goal.weight)
  const [first] = schedule
  return <section className="card grid gap-3">
    <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{t('made.title', { lift, weight: weightText(goal.weight), weeks: t('questions.weeks', { count: goal.weeks }) })}</h3>
    {isExample && <p><span className="rounded-full bg-tint px-2 py-0.5 text-sm font-semibold text-accent">{t('made.example')}</span></p>}
    {isOnTheWay && <p>{t('made.onTheWay', { weight: weightText(wanted.weight) })}</p>}
    <p>{plan.summary}</p>
    {first && <p>{t('made.starts', { day: formatDay(first.startDate) })}</p>}
    <button type="button" className="button-tint" onClick={onBack}>{t('made.back')}</button>
  </section>
}
