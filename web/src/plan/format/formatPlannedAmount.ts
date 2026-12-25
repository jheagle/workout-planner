import { showWeight } from '../../../../core/src/units/showWeight'
import type { WeightUnit } from '../../../../core/src/units/types'
import { workoutWeight } from '../../../../core/src/units/workoutWeight'
import type { PlannedExercise } from '../types'
import { t } from '../../text/t'
import { withWeight } from '../../text/withWeight'

/**
 * How much of an exercise is planned, its weight in the viewer's unit and, when the equipment's unit differs, as
 * planned in brackets: "3x5 at 65.8 kg (145 lbs)". With no weight: "2x8".
 * @param {Object} exercise - a planned_workouts row
 * @param {string} [preferredUnit='kg'] - 'kg' or 'lbs'
 * @returns {string}
 */
export const formatPlannedAmount = (exercise: Omit<PlannedExercise, 'exercise_id' | 'name'>, preferredUnit: WeightUnit = 'kg'): string => {
  const shown = showWeight(workoutWeight(exercise), preferredUnit)
  const line = t('plan.amount', { sets: exercise.sets, reps: exercise.reps })
  return shown ? withWeight(line, shown) : line
}
