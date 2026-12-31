import type { ReactNode } from 'react'
import { useState } from 'react'
import type { DateString } from '../../../core/src/dates/types'
import NextWorkouts from './NextWorkouts'
import RestedMuscles from './RestedMuscles'

type PlanScreenProps = {
  /** A new number reads the user's data again, after it changed. */
  version: number,
  /** Do a planned day now. */
  onStart: (day: DateString) => void,
  /** They have another plan now. */
  onPlanned: () => void
}

/** What to train next: the planned workouts first, or the muscles that are ready when nothing is planned. */
export default function PlanScreen({ version, onStart, onPlanned }: PlanScreenProps): ReactNode {
  const [plannedDays, setPlannedDays] = useState<number>()
  // With keys, changing the order moves them and doesn't read everything again
  const workouts = <NextWorkouts key="workouts" version={version} onStart={onStart} onPlanned={onPlanned} onLoaded={setPlannedDays} />
  const muscles = <RestedMuscles key="muscles" version={version} />
  return plannedDays === 0 ? [muscles, workouts] : [workouts, muscles]
}
