import type { BodyWeight, Exercise, ExerciseId, Workout } from '../records/types.ts'
import type { WeightUnit } from '../units/types.ts'
import { bodyWeightPoints } from './bodyWeightPoints.ts'
import { liftProgress } from './liftProgress.ts'
import type { LoadKind, ProgressData, ProgressPoint } from './types.ts'

/** A lift done on fewer days than this has nothing to show in a chart yet. */
export const FEWEST_DAYS = 3

type Rows = {
  exercises: Exercise[],
  workouts: Workout[],
  bodyWeights: BodyWeight[],
  /** The lifts whose logged weight isn't the whole load */
  loadKinds?: Map<ExerciseId, LoadKind>,
  unit?: WeightUnit
}

const rounded = (points: ProgressPoint[]): ProgressPoint[] =>
  points.map(({ date, amount }) => ({ date, amount: Math.round(amount * 100) / 100 }))

/**
 * What the progress charts show: the weigh-ins, and each lift's best estimated max a day. The trends and the phases
 * aren't included: the page works them out.
 * @param rows
 * @returns the lifts in name order, without those done on fewer than FEWEST_DAYS days
 */
export const progressData = ({ exercises, workouts, bodyWeights, loadKinds = new Map(), unit = 'kg' }: Rows): ProgressData => {
  const weighIns = bodyWeightPoints(bodyWeights, unit)
  const lifts = exercises
    .map(({ _id, name }) => ({
      _id,
      name,
      points: rounded(liftProgress(
        workouts.filter(workout => workout.exercise_id === _id),
        { unit, kind: loadKinds.get(_id) ?? 'weight', bodyWeights: weighIns }
      ))
    }))
    .filter(({ points }) => points.length >= FEWEST_DAYS)
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
  return { unit, bodyWeight: rounded(weighIns), lifts }
}
