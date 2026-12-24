import { showWeight } from '../../../../core/src/units/showWeight'
import type { WeightUnit } from '../../../../core/src/units/types'
import { workoutWeight } from '../../../../core/src/units/workoutWeight'
import type { WorkoutWithExercise } from '../types'

/**
 * One set in a line, its weight in the viewer's unit and, when the equipment's unit differs, as planned
 * in brackets: "5 at 65.8 kg (145 lbs)". With no weight: "Pull-ups: 2x8".
 * @param {Object} exercise - a planned_workouts row with its exercise's name
 * @param {string} [preferredUnit='kg'] - 'kg' or 'lbs'
 * @returns {string}
 */
export const formatSet = (completedWorkout: WorkoutWithExercise, preferredUnit: WeightUnit = 'kg'): string => {
  const shown = showWeight(workoutWeight(completedWorkout), preferredUnit)
  const load = shown ? ` at ${shown.entered ? `${shown.text} (${shown.entered})` : shown.text}` : ''
  return `${String(completedWorkout.reps)}${load}`
}
