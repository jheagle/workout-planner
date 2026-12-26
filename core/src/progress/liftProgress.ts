import type { DateString } from '../dates/types.ts'
import type { Workout } from '../records/types.ts'
import { convertWeight } from '../units/convertWeight.ts'
import type { WeightUnit } from '../units/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'
import { estimateMax } from './estimateMax.ts'
import type { LoadKind, ProgressPoint } from './types.ts'

/** Sets with more reps say little about a max, and the log has typos such as 245 reps. */
export const MOST_REPS = 30

type Options = {
  /** The unit to give the maxes in */
  unit: WeightUnit,
  /** What the logged weight means; 'weight' when left out */
  kind?: LoadKind,
  /** For 'body' and 'assisted': the weigh-ins from bodyWeightPoints, in the same unit */
  bodyWeights?: ProgressPoint[]
}

/**
 * One lift over time: the best estimated one-rep max of each day it was done. The best, since a lighter first set or
 * a back-off set doesn't mean the person got weaker that day. Left out: sets with no date or reps, or over MOST_REPS,
 * or with no weight on a lift that needs one, and body weight lifts from before the first weigh-in.
 * @param workouts - the logged sets of one exercise, in any order
 * @param options
 * @returns one point a day, in date order
 */
export const liftProgress = (workouts: Workout[], { unit, kind = 'weight', bodyWeights = [] }: Options): ProgressPoint[] => {
  const load = (workout: Workout, date: DateString): number | null => {
    const weight = workoutWeight(workout)
    const amount = weight && convertWeight(weight.amount, weight.unit, unit)
    if (kind === 'weight') return amount
    const body = bodyWeights.findLast(point => point.date <= date)?.amount
    if (body === undefined) return null
    return kind === 'body' ? body + (amount ?? 0) : body - (amount ?? 0)
  }
  const best = new Map<DateString, number>()
  for (const workout of workouts) {
    const { date, reps, rir } = workout
    if (!date || !reps || reps > MOST_REPS) continue
    const lifted = load(workout, date)
    if (lifted === null || !(lifted > 0)) continue
    best.set(date, Math.max(best.get(date) ?? 0, estimateMax(lifted, reps, rir)))
  }
  return [...best].map(([date, amount]) => ({ date, amount })).toSorted((a, b) => a.date.localeCompare(b.date))
}
