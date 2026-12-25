import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'
import type { MusclePriorityStat } from '../../../core/src/records/types'
import { readMusclePriority } from '../data/plan/readMusclePriority'
import { t } from '../text/t'

/** Enough for a session, and short enough to read at a glance. */
const SHOWN = 8

const lastWorked = (days: number): string => {
  if (days === Infinity) return t('rested.never')
  if (days === 0) return t('rested.today')
  return days === 1 ? t('rested.yesterday') : t('rested.daysAgo', { count: days })
}

function MuscleList({ muscles }: { muscles: MusclePriorityStat[] }): ReactNode {
  return <ul className="divide-y divide-rule">
    {muscles.map(({ muscleId, name, daysSinceLastWorked }) => <li key={muscleId} className="flex justify-between gap-4 py-1.5">
      <span>{name}</span> <span className="shrink-0 text-muted">{lastWorked(daysSinceLastWorked)}</span>
    </li>)}
  </ul>
}

function Muscles({ muscles }: { muscles: MusclePriorityStat[] }): ReactNode {
  if (muscles.length === 0) return <p>{t('rested.empty')}</p>
  const rested = muscles.filter(({ needsPriority }) => needsPriority)
  const others = muscles.filter(({ needsPriority }) => !needsPriority)
  const isDone = ({ weeklySets, weeklyTarget }: MusclePriorityStat): boolean => weeklySets >= weeklyTarget
  const names = (list: MusclePriorityStat[]): string => list.map(({ name }) => name).join(', ')
  const done = others.filter(isDone)
  const resting = others.filter(muscle => !isDone(muscle))

  return <>
    {rested.length === 0
      ? <p>{t('rested.none')}</p>
      : <MuscleList muscles={rested.slice(0, SHOWN)} />}
    {rested.length > SHOWN && <details>
      <summary className="cursor-pointer py-3 font-medium text-accent">{t('rested.more', { count: rested.length - SHOWN })}</summary>
      <MuscleList muscles={rested.slice(SHOWN)} />
    </details>}
    {resting.length > 0 && <p className="text-sm text-muted">{t('rested.resting', { muscles: names(resting) })}</p>}
    {done.length > 0 && <p className="text-sm text-muted">{t('rested.done', { muscles: names(done) })}</p>}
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

  return <section className="grid gap-4">
    <h2 className="text-xl font-semibold">{t('rested.title')}</h2>
    {failed && <p>{t('rested.loadFailed')}</p>}
    {!failed && !muscles && <p>{t('plan.loading')}</p>}
    {muscles && <div className="card grid gap-3 pt-2 not-has-[ul]:pt-4"><Muscles muscles={muscles} /></div>}
  </section>
}
