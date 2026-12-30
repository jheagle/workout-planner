import type { Load, SetWeight } from '../../gym/types.ts'
import type { ContextExercise } from '../types.ts'
import { harderBy } from './harderBy.ts'
import type { PlacedExercise } from './types.ts'
import { weightLoad } from './weightLoad.ts'

export type TopWeight = { path: string, weekIndex: number, exercise: ContextExercise, load: Load, weight: SetWeight }

/** Each lift's hardest weight in each week (weekIndex, in order), by exercise id. When some tie, it's the first. */
export const topWeights = (items: PlacedExercise[]): Map<string, Map<number, TopWeight>> => {
  const tops = new Map<string, Map<number, TopWeight>>()
  for (const { path, weekIndex, item: { weight }, exercise } of items) {
    const load = weightLoad(exercise)
    if (!load || !weight) continue
    const byWeek = tops.get(exercise.id) ?? new Map<number, TopWeight>()
    tops.set(exercise.id, byWeek)
    const top = byWeek.get(weekIndex)
    if (!top || harderBy(load, weight.amount, top.weight.amount) > 0) byWeek.set(weekIndex, { path, weekIndex, exercise, load, weight })
  }
  return tops
}
