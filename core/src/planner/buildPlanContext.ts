import { localDate } from '../dates/localDate.ts'
import type { DateString } from '../dates/types.ts'
import type { GymProfile } from '../gym/types.ts'
import { estimateMax } from '../progress/estimateMax.ts'
import type { Workout } from '../records/types.ts'
import { musclePriority } from '../rules/musclePriority.ts'
import { withMuscles } from '../rules/withMuscles.ts'
import { convertWeight } from '../units/convertWeight.ts'
import { groupBy } from '../utilities/groupBy.ts'
import { roundTenth } from '../utilities/roundTenth.ts'
import { bodyweightOn } from './bodyweightOn.ts'
import { buildSchedule } from './buildSchedule.ts'
import { contextExercise } from './contextExercise.ts'
import { contextMuscles } from './contextMuscles.ts'
import type { ContextExercise, ContextPriority, DatedBodyweight, Goal, PlanContext, PlanRows } from './types.ts'

type Options = {
  goal: Goal,
  profile: GymProfile,
  rows: PlanRows,
  /**
   * What they say they can lift, as workouts. Each counts for its lift's estimated max and last session, but it trained no
   * muscle.
   */
  stated?: Workout[],
  today: Date
}

/** Every exercise this gym has all the equipment for, without the no-gos, by name. */
const exercisesFor = ({ profile, rows, stated = [] }: Options, today: DateString): ContextExercise[] => {
  const musclesById = new Map(rows.muscles.map(muscle => [muscle._id, muscle]))
  const equipmentKeys = new Map(rows.equipment.map(({ _id, key }) => [_id, key]))
  const links = groupBy(rows.exerciseMuscle, ({ exercise_id }) => exercise_id)
  const equipment = groupBy(rows.exerciseEquipment, ({ exercise_id }) => exercise_id)
  const done = [...rows.workouts, ...stated].filter((workout): workout is Workout & { date: DateString } => workout.date !== undefined && workout.date <= today)
  const workouts = groupBy(done, ({ exercise_id }) => exercise_id)
  return rows.exercises
    .map(exercise => contextExercise({
      exercise,
      equipment: (equipment.get(exercise._id) ?? []).map(({ equipment_id }) => equipmentKeys.get(equipment_id) ?? equipment_id),
      muscles: contextMuscles(links.get(exercise._id) ?? [], musclesById),
      workouts: workouts.get(exercise._id) ?? [],
      profile,
      bodyWeights: rows.bodyWeights ?? [],
      today
    }))
    .filter(({ id, equipment }) => !profile.avoid?.includes(id) && equipment.every(key => profile.equipment[key]))
    .sort((first, second) => first.name.localeCompare(second.name))
}

const goalFor = (goal: Goal, exercises: ContextExercise[], bodyweight: DatedBodyweight | null, { unit }: GymProfile): PlanContext['goal'] => {
  const exercise = exercises.find(({ id }) => id === goal.exerciseId)
  // A goal on a belt (dips + 45 lbs) is bodyweight plus the belt, like its estimated max
  const body = exercise?.addedLoad && bodyweight ? bodyweight.amount : 0
  const target = estimateMax(body + convertWeight(goal.weight.amount, goal.weight.unit, unit), goal.reps)
  return { ...goal, name: exercise?.name ?? null, estimatedMax: exercise?.estimatedMax ?? null, targetMax: { amount: roundTenth(target), unit } }
}

const priorityFor = ({ rows, today }: Options): ContextPriority[] => {
  const keys = new Map(rows.muscles.map(({ _id, key }) => [_id, key]))
  return musclePriority(rows.muscles, withMuscles(rows.workouts, rows.exerciseMuscle), today)
    .map(({ muscleId, name, weeklySets, daysSinceLastWorked, needsPriority }) => ({
      muscleId: keys.get(muscleId) ?? muscleId,
      name,
      weeklySets,
      daysSinceLastWorked: Number.isFinite(daysSinceLastWorked) ? daysSinceLastWorked : null,
      needsPriority
    }))
}

/** What a plan is built from, gathered by code and never by the model. Only today's local date counts, not its time. */
export const buildPlanContext = (options: Options): PlanContext => {
  const { goal, profile, rows, today } = options
  const date = localDate(today)
  const bodyweight = bodyweightOn(rows.bodyWeights ?? [], profile, date)
  const exercises = exercisesFor(options, date)
  return {
    today: date,
    goal: goalFor(goal, exercises, bodyweight, profile),
    profile,
    bodyweight,
    schedule: buildSchedule({ weeks: goal.weeks, profile, today, startDate: goal.startDate }),
    exercises,
    musclePriority: priorityFor(options)
  }
}
