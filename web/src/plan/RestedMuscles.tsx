import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { MusclePriorityStat } from '../../../core/src/records/types'
import { readMusclePriority } from '../data/plan/readMusclePriority'

/** Enough for a session, and short enough to read at a glance. */
const SHOWN = 8

const lastWorked = (days: number): string => {
  if (days === Infinity) return 'not yet'
  if (days === 0) return 'today'
  return days === 1 ? 'yesterday' : `${String(days)} days ago`
}

function MuscleList({ muscles }: { muscles: MusclePriorityStat[] }): ReactNode {
  return <ul>
    {muscles.map(({ muscleId, name, daysSinceLastWorked }) => <li key={muscleId} className="flex justify-between gap-4 py-1">
      <span>{name}</span> <span className="shrink-0 text-neutral-600">{lastWorked(daysSinceLastWorked)}</span>
    </li>)}
  </ul>
}

function Muscles({ muscles }: { muscles: MusclePriorityStat[] }): ReactNode {
  if (muscles.length === 0) return <p>Log a workout, and the muscles that are rested show here.</p>
  const rested = muscles.filter(({ needsPriority }) => needsPriority)
  const others = muscles.filter(({ needsPriority }) => !needsPriority)
  const isDone = ({ weeklySets, weeklyTarget }: MusclePriorityStat): boolean => weeklySets >= weeklyTarget
  const names = (list: MusclePriorityStat[]): string => list.map(({ name }) => name).join(', ')
  const done = others.filter(isDone)
  const resting = others.filter(muscle => !isDone(muscle))

  return <>
    {rested.length === 0
      ? <p>Everything is resting or done for the week. A good day off.</p>
      : <MuscleList muscles={rested.slice(0, SHOWN)} />}
    {rested.length > SHOWN && <details>
      <summary className="flex min-h-11 cursor-pointer items-center underline">{rested.length - SHOWN} more</summary>
      <MuscleList muscles={rested.slice(SHOWN)} />
    </details>}
    {resting.length > 0 && <p>Still resting: {names(resting)}.</p>}
    {done.length > 0 && <p>Done for the week: {names(done)}.</p>}
  </>
}

/**
 * The muscles that had their rest and still need work this week, the ones furthest behind first.
 * @param props.version - A new number reads the workouts again, after they changed.
 */
export default function RestedMuscles({ version = 0 }: { version?: number }): ReactNode {
  const [muscles, setMuscles] = useState<MusclePriorityStat[]>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let isMounted = true
    readMusclePriority(new Date()).then(
      found => { if (isMounted) setMuscles(found) },
      () => { if (isMounted) setFailed(true) }
    )
    return () => { isMounted = false }
  }, [version])

  return <section className="grid gap-2">
    <h2 className="text-xl font-semibold">Ready to train</h2>
    {failed && <p>Unable to load your muscles.</p>}
    {!failed && !muscles && <p>Loading...</p>}
    {muscles && <Muscles muscles={muscles} />}
  </section>
}
