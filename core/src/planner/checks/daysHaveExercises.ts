import type { PlanRule } from './types.ts'

/** Every training day has at least one exercise. */
export const daysHaveExercises: PlanRule = ({ days }) => days
  .filter(({ day }) => !day.exercises.length)
  .map(({ path }) => ({ path: `${path}.exercises`, message: 'a training day needs at least one exercise' }))
