import type { ReactNode } from 'react'
import { useId, useState } from 'react'
import { addDays } from '../../../core/src/dates/addDays'
import { localDate } from '../../../core/src/dates/localDate'
import { parseDate } from '../../../core/src/dates/parseDate'
import type { DateString } from '../../../core/src/dates/types'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { GoalAdvice } from '../../../core/src/planner/goalAdvice'
import { planStart } from '../../../core/src/planner/planStart'
import { formatDay } from '../plan/format/formatDay'
import { t } from '../text/t'
import OutOfReach from './OutOfReach'

/** The weights are for how strong they are now, so a plan can't wait for long. */
const MOST_DAYS_AHEAD = 28

/** The first training day from this one on, this one too. */
const trainingDayFrom = (date: DateString, trainingDays: number[]): DateString => {
  const before = parseDate(addDays(date, -1))
  return before ? planStart(before, undefined, trainingDays) : date
}

type Goal = NonNullable<PlanAnswers['goal']>

/** What to make a plan with. */
export type PlanChoice = {
  /** Only a day they picked. */
  startDate?: DateString | undefined,
  /** What they change about their goal, since it's out of reach. */
  changes?: Partial<Goal>,
  /** They go on with a goal that's out of reach. */
  isOwnDecision?: boolean
}

type MakePlanProps = {
  goal: Goal,
  trainingDays: number[],
  /** The day they picked. Undefined is the first training day after today, and empty is a day that isn't filled in. */
  day: string | undefined,
  onDay: (day: string) => void,
  /** The goal is out of reach, so they decide what to do first. */
  advice: GoalAdvice | undefined,
  /** Why the last try gave no plan. */
  problem: string,
  onMake: (choice: PlanChoice) => void
}

/** The end of the questions: when to start, what's sent, and the button to have the plan made. */
export default function MakePlan({ goal, trainingDays, day, onDay, advice, problem, onMake }: MakePlanProps): ReactNode {
  const id = useId()
  const [isWrongDay, setIsWrongDay] = useState(false)
  const today = localDate()
  const last = addDays(today, MOST_DAYS_AHEAD)
  const usual = trainingDayFrom(addDays(today, 1), trainingDays)
  const shown = (day ?? usual) as DateString
  const isPossible = parseDate(shown) !== null && shown >= today && shown <= last

  const makeWith = (choice: PlanChoice): void => {
    setIsWrongDay(!isPossible)
    // Their usual day moves along with today, so it isn't one they picked
    if (isPossible) onMake({ ...choice, startDate: shown === usual ? undefined : shown })
  }
  const firstWorkout = isPossible ? trainingDayFrom(shown, trainingDays) : shown

  return <div className="grid gap-4">
    <div>
      <label htmlFor={id} className="field-label">{t('make.day')}</label>
      <input id={id} type="date" className="w-full" value={shown} min={today} max={last} aria-describedby={`${id}-first ${id}-problem`} aria-invalid={isWrongDay && !isPossible} onChange={event => { onDay(event.target.value) }} />
      <p id={`${id}-first`} className="mt-1 text-sm text-muted">{firstWorkout !== shown && t('make.firstWorkout', { day: formatDay(firstWorkout) })}</p>
    </div>
    <p className="text-sm text-muted">{t('make.sent')} <a href="#privacy" className="link">{t('make.whatIsSent')}</a></p>
    <p id={`${id}-problem`} role="alert" className="font-semibold empty:-mt-4">{isWrongDay && !isPossible ? t('make.wrongDay', { from: today, to: last }) : problem}</p>
    {advice
      ? <OutOfReach
        goal={goal}
        advice={advice}
        onUseWeight={weight => { makeWith({ changes: { weight } }) }}
        onUseWeeks={weeks => { makeWith({ changes: { weeks } }) }}
        onGoOn={() => { makeWith({ isOwnDecision: true }) }}
      />
      : <button type="button" className="button-main" onClick={() => { makeWith({}) }}>{t('make.make')}</button>}
  </div>
}
