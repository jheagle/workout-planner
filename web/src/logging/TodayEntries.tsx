import type { ReactNode } from 'react'
import type { LoggingExercise, SavedEntry } from '../../../core/src/logging/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { formatLine } from './format/formatLine'
import { t } from '../text/t'

type TodayEntriesProps = {
  /** Today's entries, in the order they were saved. */
  entries: SavedEntry[],
  exercises: LoggingExercise[],
  onRemove: (entry: SavedEntry) => void
}

/** What's logged today, by exercise. */
export default function TodayEntries({ entries, exercises, onRemove }: TodayEntriesProps): ReactNode {
  if (entries.length === 0) return <p>{t('log.nothingToday')}</p>
  const preferredUnit = readPreferredUnit()
  return Object.entries(Object.groupBy(entries, entry => entry.exercise_id)).map(([exerciseId, lines = []]) => {
    const name = exercises.find(({ _id }) => _id === exerciseId)?.name ?? t('log.unknownExercise')
    return <article key={exerciseId}>
      <h3 className="font-semibold">{name}</h3>
      <ol>
        {lines.map(entry => {
          const text = formatLine(entry, preferredUnit)
          return <li key={entry._id} className="flex items-center justify-between gap-4 py-1">
            {text}
            <button type="button" aria-label={t('log.removeLine', { name, line: text })} onClick={() => { onRemove(entry) }}>{t('log.remove')}</button>
          </li>
        })}
      </ol>
    </article>
  })
}
