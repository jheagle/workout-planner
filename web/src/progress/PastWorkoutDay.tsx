import type { ReactNode } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { countSets } from '../../../core/src/logging/countSets'
import type { PastWorkout } from '../../../core/src/logging/pastWorkouts'
import type { ExerciseId } from '../../../core/src/records/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatLine } from '../logging/format/formatLine'
import { formatDay } from '../plan/format/formatDay'
import { t } from '../text/t'

type PastWorkoutDayProps = {
  workout: PastWorkout,
  names: ReadonlyMap<ExerciseId, string>,
  /** Do the same today. */
  onAgain: (date: DateString) => void
}

/** One day: when and how much, and folded under it everything that was done. */
export default function PastWorkoutDay({ workout: { date, exercises }, names, onAgain }: PastWorkoutDayProps): ReactNode {
  const unit = readPreferredUnit()
  return <details>
    <summary className="cursor-pointer py-3">
      <span className="font-medium">{formatDay(date)}</span>
      <span className="block text-sm text-muted">{t('plan.size', {
        exercises: t('plan.exerciseCount', { count: exercises.length }),
        sets: t('plan.setCount', { count: countSets(exercises.flatMap(({ lines }) => lines)) })
      })}</span>
    </summary>
    <ul className="grid gap-2 pb-3">
      {exercises.map(({ exercise_id: id, lines }) => <li key={id}>
        <span className="font-medium">{names.get(id) ?? t('log.unknownExercise')}</span>
        <ul className="text-sm text-muted tabular-nums">
          {/* Two lines can be the same, and they never move */}
          {lines.map((line, index) => <li key={`${id} ${String(index)}`}>{formatLine(line, unit)}</li>)}
        </ul>
      </li>)}
    </ul>
    <button type="button" className="button-tint mb-3 w-full" aria-label={t('again.doDay', { day: formatDay(date) })} onClick={() => { onAgain(date) }}>{t('again.do')}</button>
  </details>
}
