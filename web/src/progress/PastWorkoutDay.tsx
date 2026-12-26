import type { ReactNode } from 'react'
import { parseDate } from '../../../core/src/dates/parseDate'
import type { PastWorkout } from '../../../core/src/logging/pastWorkouts'
import type { ExerciseId } from '../../../core/src/records/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatLine } from '../logging/format/formatLine'
import { LOCALE } from '../text/locale'
import { t } from '../text/t'

const weekdays = new Intl.DateTimeFormat(LOCALE, { weekday: 'long' })

type PastWorkoutDayProps = {
  workout: PastWorkout,
  names: ReadonlyMap<ExerciseId, string>
}

/** One day: when and how much, and folded under it everything that was done. */
export default function PastWorkoutDay({ workout: { date, exercises }, names }: PastWorkoutDayProps): ReactNode {
  const parsed = parseDate(date)
  const unit = readPreferredUnit()
  return <details>
    <summary className="cursor-pointer py-3">
      <span className="font-medium">{t('past.day', { weekday: parsed ? weekdays.format(parsed) : '', date })}</span>
      <span className="block text-sm text-muted">{t('plan.size', {
        exercises: t('plan.exerciseCount', { count: exercises.length }),
        sets: t('plan.setCount', { count: exercises.flatMap(({ lines }) => lines).reduce((sum, { sets = 1 }) => sum + sets, 0) })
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
  </details>
}
