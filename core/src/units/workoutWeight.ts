<<<<<<< HEAD
import type { Weight, WorkoutWeight } from "./types"
import { readWeightText } from "./readWeightText"
=======
import type { Weight, WorkoutWeight } from "./types.ts"
import { readWeightText } from "./readWeightText.ts"
>>>>>>> main

/**
 * A workout's weight, or null when it has none: `weight` and `unit`, or the old `weight_effort` text ('180lbs',
 * '2x40lbs', which is 80 lbs), so rows from before the change still read.
 * @param {{weight: (string|number|undefined), unit: (string|undefined), weight_effort: (string|undefined)}} workout
 * @returns {{amount: number, unit: string}|null}
 */
export const workoutWeight = (workout: WorkoutWeight): Weight => {
<<<<<<< HEAD
  if (workout.weight !== undefined && workout.weight !== null) {
=======
  // An empty weight (a cleared input) is no weight, not 0
  if (workout.weight !== undefined && workout.weight !== null && String(workout.weight).trim() !== '') {
>>>>>>> main
    return { amount: Number(workout.weight), unit: workout.unit || 'lbs' }
  }
  return readWeightText(workout.weight_effort || '').weight
}
