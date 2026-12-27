import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import { localDate } from '../../../core/src/dates/localDate'
import type { PastWorkouts as Past } from '../data/progress/readPastWorkouts'
import { readPastWorkouts } from '../data/progress/readPastWorkouts'
import { t } from '../text/t'
import PastWorkoutDay from './PastWorkoutDay'

/** How many days show at first, and how many more each time. */
const DAYS = 10

/**
 * The workouts from before today, folded away so the charts stay near. Not there until there is one.
 * @param props.version - A new number reads the data again, after it changed.
 * @param props.onAgain - Do a past day's workout again.
 */
export default function PastWorkouts({ version, onAgain }: { version: number, onAgain: (date: DateString) => void }): ReactNode {
  const [past, setPast] = useState<Past>()
  const [shown, setShown] = useState(DAYS)

  useEffect(() => {
    let isMounted = true
    readPastWorkouts(localDate()).then(
      read => { if (isMounted) setPast(read) },
      // The charts read the same data, and say so when it can't be read
      () => { if (isMounted) setPast(undefined) }
    )
    return () => { isMounted = false }
  }, [version])

  if (!past || past.workouts.length === 0) return null
  const { workouts, names } = past
  return <details className="card py-1">
    <summary className="cursor-pointer py-3 font-heading font-semibold">{t('past.title')}</summary>
    <ol className="divide-y divide-rule border-t border-rule">
      {workouts.slice(0, shown).map(workout => <li key={workout.date}><PastWorkoutDay workout={workout} names={names} onAgain={onAgain} /></li>)}
    </ol>
    {workouts.length > shown && <button type="button" className="button-tint mb-3 w-full" onClick={() => { setShown(count => count + DAYS) }}>{t('past.more')}</button>}
  </details>
}
