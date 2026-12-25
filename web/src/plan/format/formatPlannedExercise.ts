import { showWeight } from '../../../../core/src/units/showWeight'
import type { WeightUnit } from '../../../../core/src/units/types'
import { workoutWeight } from '../../../../core/src/units/workoutWeight'
import type { PlannedExercise } from '../types'
import { t } from '../../text/t'
import { withWeight } from '../../text/withWeight'

/**
 * One planned exercise in a line, its weight in the viewer's unit and, when the equipment's unit differs, as planned
 * in brackets: "Bench Press: 3x5 at 65.8 kg (145 lbs)". With no weight: "Pull-ups: 2x8".
 * @param {Object} exercise - a planned_workouts row with its exercise's name
 * @param {string} [preferredUnit='kg'] - 'kg' or 'lbs'
 * @returns {string}
 */
export const formatPlannedExercise = (exercise: Omit<PlannedExercise, 'exercise_id'>, preferredUnit: WeightUnit = 'kg'): string => {
  const shown = showWeight(workoutWeight(exercise), preferredUnit)
  const line = t('plan.exercise', { name: exercise.name, sets: exercise.sets, reps: exercise.reps })
  return shown ? withWeight(line, shown) : line
}
