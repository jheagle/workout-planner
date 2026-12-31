import { isAssisted } from '../gym/isAssisted.ts'
import { roundToEquipment } from '../gym/roundToEquipment.ts'
import type { SetWeight } from '../gym/types.ts'
import { dayNumberOf } from '../planner/checks/dayNumberOf.ts'
import { firstWeekday } from '../planner/checks/firstWeekday.ts'
import type { ProposedExercise, ProposedPlan } from '../planner/checks/types.ts'
import { weightLoad } from '../planner/checks/weightLoad.ts'
import type { ContextExercise, PlanContext, ScheduleWeek } from '../planner/types.ts'
import { estimateMax } from '../progress/estimateMax.ts'

const SETS: Record<ScheduleWeek['kind'], number> = { build: 3, lighter: 1, taper: 2, test: 1 }
const OTHER_EXERCISES = 2
const OTHER_REPS = 10
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7]

/** The goal's lift, a little heavier each week, until the last one has the goal's weight. */
const goalLift = (exercise: ContextExercise, { goal, schedule }: PlanContext, weekIndex: number): ProposedExercise => {
  const load = weightLoad(exercise)
  const { amount, unit } = goal.targetMax
  const from = Math.min(exercise.estimatedMax?.amount ?? amount, amount) / amount
  // A lighter week stays at the weight of the week before
  const at = schedule[weekIndex]?.kind === 'lighter' ? weekIndex - 1 : weekIndex
  const share = from + (1 - from) * at / Math.max(1, schedule.length - 1)
  const weight: SetWeight = share === 1 ? goal.weight : { amount: amount * share / estimateMax(1, goal.reps), unit }
  return {
    exerciseId: exercise.id,
    equipmentId: exercise.loadedEquipment ?? exercise.addedEquipment ?? null,
    sets: SETS[schedule[weekIndex]?.kind ?? 'build'],
    reps: goal.reps,
    weight: load && roundToEquipment(weight, load)
  }
}

/** Another exercise, the same every week: the weight of last time, or the lightest there is. */
const otherLift = ({ id, load, loadedEquipment, last }: ContextExercise, kind: ScheduleWeek['kind']): ProposedExercise => ({
  exerciseId: id,
  equipmentId: loadedEquipment,
  sets: SETS[kind],
  reps: OTHER_REPS,
  weight: load && roundToEquipment(last?.weight ?? { amount: load.min, unit: load.unit }, load)
})

/**
 * A made-up plan, to try the screens with until the real planner is there. It has the goal, the days and the weeks that were
 * asked for, and weights the equipment can make. It isn't checked for rest or time, so nobody should train with it.
 * @param context
 * @param summary - what it says about itself
 * @throws when the goal's lift can't be done with this equipment
 */
export const examplePlan = (context: PlanContext, summary: string): ProposedPlan => {
  const { goal, exercises, schedule, profile: { trainingDays = EVERY_DAY } } = context
  const lift = exercises.find(({ id }) => id === goal.exerciseId)
  if (!lift) throw new Error("The goal's lift can't be done with this equipment")
  const others = exercises
    .filter(exercise => exercise !== lift && !isAssisted(exercise.load))
    .toSorted((first, second) => Number(second.last !== null) - Number(first.last !== null))
    .slice(0, OTHER_EXERCISES)
  const first = firstWeekday(context)
  // In the order they come, for a week that starts on a Thursday
  const days = trainingDays.toSorted((a, b) => dayNumberOf(0, a, first) - dayNumberOf(0, b, first))
  return {
    summary,
    weeks: schedule.map(({ week, kind }, weekIndex) => ({
      week,
      days: days.map(dayOfWeek => ({
        dayOfWeek,
        exercises: [goalLift(lift, context, weekIndex), ...others.map(other => otherLift(other, kind))]
      }))
    }))
  }
}
