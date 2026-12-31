import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import type { SetWeight } from '../../../core/src/gym/types'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { GoalAdvice } from '../../../core/src/planner/goalAdvice'
import { t } from '../text/t'
import { weightText } from './weightText'

type OutOfReachProps = {
  goal: NonNullable<PlanAnswers['goal']>,
  advice: GoalAdvice,
  onUseWeight: (weight: SetWeight) => void,
  onUseWeeks: (weeks: number) => void,
  onGoOn: () => void
}

/** Says that the goal is out of reach, and what fits better. They decide. */
export default function OutOfReach({ goal, advice: { weeks, weight, isMilestone }, onUseWeight, onUseWeeks, onGoOn }: OutOfReachProps): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  // The button that led here is gone
  useEffect(() => { heading.current?.focus() }, [])

  const weeksText = (count: number): string => t('questions.weeks', { count })
  const own = weightText(goal.weight)
  const milestone = isMilestone ? weight : null
  return <div className="grid gap-3 rounded-lg bg-tint p-3">
    <h4 ref={heading} tabIndex={-1} className="font-semibold outline-none">{t('make.far.title', { goal: t('questions.setOf', { weight: own, reps: goal.reps }), weeks: weeksText(goal.weeks) })}</h4>
    {milestone && <p>{t('make.far.milestone', { weight: weightText(milestone) })}</p>}
    {weeks !== null && <p>{t('make.far.weeks', { weeks: weeksText(weeks) })}</p>}
    {!milestone && weeks === null && <p>{t(weight ? 'make.far.neither' : 'make.far.tooHeavy')}</p>}
    {milestone && <button type="button" className="button-main" onClick={() => { onUseWeight(milestone) }}>{t('make.far.useWeight', { weight: weightText(milestone) })}</button>}
    {weeks !== null && <button type="button" className={milestone ? '' : 'button-main'} onClick={() => { onUseWeeks(weeks) }}>{t('make.far.useWeeks', { weeks: weeksText(weeks) })}</button>}
    {weight && <>
      <p>{t('make.far.own', { weight: own })}</p>
      <button type="button" onClick={onGoOn}>{t('make.far.goOn', { weight: own })}</button>
    </>}
  </div>
}
