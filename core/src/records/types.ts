import type { DateString } from "../dates/types.ts"
import type { NumericString } from "../utilities/types.ts"
import type { WeightUnit } from "../units/types.ts"
import type { WorkoutType } from "./workoutTypes.ts"

export type UUID = ReturnType<typeof crypto.randomUUID>

export type MuscleId = UUID

export type Muscle = {
  _id: MuscleId,
  /** Never translated or shown: code and the planner name a muscle by it (WP-60). */
  key: string,
  name: string,
  alias?: string,
  image?: string,
  parent_id?: MuscleId
}

export type ExerciseId = UUID

export type Exercise = {
  _id: ExerciseId,
  name: string,
  description?: string,
  custom?: boolean
}

export type ExerciseMuscleId = UUID

export type ExerciseMuscle = {
  _id: ExerciseMuscleId,
  exercise_id: ExerciseId,
  muscle_id: MuscleId,
  muscle_rank: number
}

export type WorkoutId = UUID

export type Workout = {
  _id: WorkoutId,
  exercise_id: ExerciseId,
  reps?: number,
  sets?: number,
  note?: string,
  order?: number,
  date?: DateString,
  weight?: NumericString,
  unit?: WeightUnit,
  seconds?: number,
  source?: string,
  /** When it was logged on the phone, in UTC (ISO 8601) */
  saved_at?: string,
  /** None on workouts stored before there were types: those are strength */
  type?: WorkoutType
}

/** One weigh-in, as it was entered. */
export type BodyWeight = {
  _id: UUID,
  date: DateString,
  weight: NumericString,
  unit: WeightUnit,
  source?: string
}

export type MuscleByExercise = {
  _id: MuscleId,
  rank: number
}

export type WorkoutWithMuscles = Workout & {
  muscles: MuscleByExercise[]
}

export type MusclePriorityStat = {
  muscleId: MuscleId,
  name: string,
  group: string,
  daysSinceLastWorked: number,
  timesWorkedThisWeek: number,
  weeklySets: number,
  weeklyTarget: number,
  needsPriority: boolean
}

export type DayKind = 'build' | 'lighter' | 'taper' | 'test'

/** A planned_workouts row with its exercise's name, as getPlannedDays gives it. */
export type PlannedExercise = {
  name: string,
  sets: number,
  reps: number,
  weight?: NumericString,
  unit?: WeightUnit
}

/** One day of the active plan: its exercises in order. */
export type PlannedDay = {
  date: DateString,
  week: number,
  kind: DayKind,
  exercises?: PlannedExercise[]
}
