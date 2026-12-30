import type { GymProfile, SetWeight } from '../gym/types.ts'
import { estimateMax } from '../progress/estimateMax.ts'
import type { BodyWeight, Workout } from '../records/types.ts'
import { convertWeight } from '../units/convertWeight.ts'
import { workoutWeight } from '../units/workoutWeight.ts'
import { roundTenth } from '../utilities/roundTenth.ts'
import { bodyweightOn } from './bodyweightOn.ts'

type Options = {
  /** One exercise's, from the days that count. */
  workouts: Workout[],
  profile: Pick<GymProfile, 'unit' | 'bodyweight'>,
  bodyWeights: BodyWeight[],
  /**
   * Pull-ups and dips lift the whole body: their max is of bodyweight plus anything added (a dip belt), so sets without
   * added weight count too.
   */
  liftsBody: boolean
}

/** The best one-rep max that an exercise's sets come to, in the profile's unit. Null when none has what it takes. */
export const bestEstimatedMax = ({ workouts, profile, bodyWeights, liftsBody }: Options): SetWeight | null => {
  const maxes = workouts.flatMap(workout => {
    const weight = workoutWeight(workout)
    const body = liftsBody && workout.date ? bodyweightOn(bodyWeights, profile, workout.date) : null
    if (!workout.reps || (liftsBody ? !body : !weight)) return []
    const added = weight ? convertWeight(weight.amount, weight.unit, profile.unit) : 0
    return [estimateMax((body?.amount ?? 0) + added, workout.reps, workout.rir)]
  })
  return maxes.length ? { amount: roundTenth(Math.max(...maxes)), unit: profile.unit } : null
}
