import type { PlacedExercise } from './types.ts'

/**
 * The weighted sets each muscle, or each muscle group, gets on each day (dayNumber): an exercise's sets times the muscle's
 * share of it. 3 sets of bench at 50% triceps are 1.5 for the triceps.
 */
export const weightedSets = (items: PlacedExercise[], per: 'muscleId' | 'groupId'): Map<string, Map<number, number>> => {
  const totals = new Map<string, Map<number, number>>()
  for (const { dayNumber, item, exercise } of items) {
    const sets = Number.isInteger(item.sets) ? item.sets : 0 // setsAndRepsInRange reports the others
    for (const { [per]: id, share } of exercise.muscles) {
      const byDay = totals.get(id) ?? new Map<number, number>()
      totals.set(id, byDay.set(dayNumber, (byDay.get(dayNumber) ?? 0) + sets * share / 100))
    }
  }
  return totals
}
