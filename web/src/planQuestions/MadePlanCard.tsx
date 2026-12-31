import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { localDate } from '../../../core/src/dates/localDate'
import type { DateString } from '../../../core/src/dates/types'
import { madePlanDays } from '../../../core/src/madePlan/madePlanDays'
import { planFromToday } from '../../../core/src/madePlan/planFromToday'
import type { MadePlan } from '../../../core/src/madePlan/types'
import type { PlanAnswers } from '../../../core/src/planAnswers/types'
import type { QuestionData } from '../data/plan/readQuestionData'
import { startMadePlan } from '../data/plan/startMadePlan'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import ExampleTag from '../plan/ExampleTag'
import { formatDay } from '../plan/format/formatDay'
import { t } from '../text/t'
import MadePlanWeek from './MadePlanWeek'
import UsePlan from './UsePlan'
import { weightText } from './weightText'

type MadePlanCardProps = {
  madePlan: MadePlan,
  exercises: QuestionData['exercises'],
  /** The goal in their answers. The plan can work up to less. */
  wanted: PlanAnswers['goal'],
  /** It was just made here: the button that led here is gone. */
  isFocused: boolean,
  /** The last day of the plan they have now, if there is one. */
  plannedUntil: DateString | undefined,
  /** Its workouts are the planned ones now. */
  onUsed: () => void,
  onBack: () => void
}

/** The plan that waits for their choice. */
export default function MadePlanCard({ madePlan, exercises, wanted, isFocused, plannedUntil, onUsed, onBack }: MadePlanCardProps): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  // They may be reading something else on this screen by now
  useEffect(() => { if (isFocused) heading.current?.focus({ preventScroll: true }) }, [isFocused])

  const { plan, goal, schedule, isExample, made } = planFromToday(madePlan, localDate())
  const names = new Map<string, string>(exercises.map(({ _id, name }) => [_id, name]))
  const days = madePlanDays({ ...madePlan, schedule }, names)
  const isOnTheWay = wanted?.exerciseId === goal.exerciseId && weightText(wanted.weight) !== weightText(goal.weight)
  const [first] = schedule
  const isMoved = first?.startDate !== madePlan.schedule[0]?.startDate
  return <section className="card grid gap-3">
    <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{t('made.title', { lift: names.get(goal.exerciseId) ?? '', weight: weightText(goal.weight), weeks: t('questions.weeks', { count: goal.weeks }) })}</h3>
    {isExample && <ExampleTag />}
    {isOnTheWay && <p>{t('made.onTheWay', { weight: weightText(wanted.weight) })}</p>}
    <p>{plan.summary}</p>
    {first && <p>{t(isMoved ? 'made.moved' : 'made.starts', { day: formatDay(first.startDate), made })}</p>}
    <div className="divide-y divide-rule border-y border-rule">
      {schedule.map(({ week }, index) => <MadePlanWeek key={week} week={week} days={days.filter(day => day.week === week)} isOpen={index === 0} unit={readPreferredUnit()} />)}
    </div>
    <UsePlan
      plannedUntil={plannedUntil}
      onUse={async () => {
        await startMadePlan(madePlan, localDate())
        onUsed()
      }}
      onBack={onBack}
    />
  </section>
}
