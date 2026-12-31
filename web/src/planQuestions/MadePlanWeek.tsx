import type { ReactNode } from 'react'
import type { PlannedDay } from '../../../core/src/records/types'
import type { WeightUnit } from '../../../core/src/units/types'
import { formatDay } from '../plan/format/formatDay'
import { formatPlannedAmount } from '../plan/format/formatPlannedAmount'
import PlannedExerciseLine from '../plan/PlannedExerciseLine'
import { t } from '../text/t'

type MadePlanWeekProps = {
  week: number,
  days: PlannedDay[],
  isOpen: boolean,
  unit: WeightUnit
}

/** One week of a made plan, that opens with a tap. */
export default function MadePlanWeek({ week, days, isOpen, unit }: MadePlanWeekProps): ReactNode {
  const kind = days[0]?.kind ?? 'build'
  return <details open={isOpen}>
    <summary className="cursor-pointer py-3 font-medium text-accent">{kind === 'build' ? t('made.week', { week }) : t('made.weekOfKind', { week, kind: t(`plan.kind.${kind}`) })}</summary>
    <div className="grid gap-4 pb-3">
      {days.map(({ date, exercises = [] }) => <div key={date}>
        <h4 className="text-sm text-muted">{formatDay(date)}</h4>
        <ol className="divide-y divide-rule">
          {exercises.map(exercise => <li key={exercise.exercise_id} className="py-2"><PlannedExerciseLine name={exercise.name} amount={formatPlannedAmount(exercise, unit)} /></li>)}
        </ol>
      </div>)}
    </div>
  </details>
}
