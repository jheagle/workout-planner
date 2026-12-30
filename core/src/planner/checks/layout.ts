import type { PlanContext } from '../types.ts'
import type { PlacedExercise, PlanLayout, ProposedPlan } from './types.ts'

/** A plan as flat lists, each entry with its path. */
export const layout = ({ weeks }: ProposedPlan, { exercises }: Pick<PlanContext, 'exercises'>): PlanLayout => {
  const byId = new Map<string, PlacedExercise['exercise']>(exercises.map(exercise => [exercise.id, exercise]))
  const days = weeks.flatMap((week, weekIndex) => week.days.map((day, dayIndex) => ({
    path: `weeks[${String(weekIndex)}].days[${String(dayIndex)}]`,
    weekIndex,
    dayNumber: weekIndex * 7 + day.dayOfWeek,
    day
  })))
  const items: PlanLayout['items'] = []
  const unknown: PlanLayout['unknown'] = []
  for (const { path, weekIndex, dayNumber, day } of days) {
    day.exercises.forEach((item, index) => {
      const placed = { path: `${path}.exercises[${String(index)}]`, weekIndex, dayNumber, item }
      const exercise = byId.get(item.exerciseId)
      if (exercise) items.push({ ...placed, exercise })
      else unknown.push(placed)
    })
  }
  return { weeks, days, items, unknown }
}
