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
  custom?: boolean,
  /** The muscles one of the user's own works, on the phone. A shared one has them in ExerciseMuscle rows */
  muscles?: MuscleByExercise[]
}

export type ExerciseMuscleId = UUID

export type ExerciseMuscle = {
  _id: ExerciseMuscleId,
  exercise_id: ExerciseId,
  muscle_id: MuscleId,
  muscle_rank: number
}

/** That an exercise works a muscle, and how much (0-100). */
export type MuscleLink = Omit<ExerciseMuscle, '_id'> & { _id?: ExerciseMuscleId }

export type EquipmentId = UUID

export type Equipment = {
  _id: EquipmentId,
  /** Never translated or shown. A list kept on the phone from before it was added has none. */
  key?: string,
  name: string
}

export type ExerciseEquipment = {
  exercise_id: ExerciseId,
  equipment_id: EquipmentId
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
  /** Reps in reserve: how many more were possible. 0 is to failure; none when it wasn't said */
  rir?: number,
  source?: string,
  /** When it was logged on the phone, in UTC (ISO 8601) */
  saved_at?: string,
  /** The planned exercise this was done in place of. Only on the phone: the import leaves it out */
  instead_of?: ExerciseId,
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
  exercise_id: ExerciseId,
  name: string,
  /** What it's done with, when the name doesn't say so (unsaidEquipment). */
  equipment?: string,
  sets: number,
  reps: number,
  weight?: NumericString,
  unit?: WeightUnit
}

/** A saved plan. It has more about its goal, for the planner. */
export type Plan = {
  _id: UUID,
  created: DateString,
  /** Only 'active' ones are shown */
  status: string,
  /** Made up, to try the screens with. Nobody should train with it. */
  is_example?: true
}

/** One exercise of one day of a plan, as it's stored. */
export type PlannedWorkout = {
  _id: UUID,
  plan_id: UUID,
  date: DateString,
  week: number,
  kind: DayKind,
  exercise_id: ExerciseId,
  sets: number,
  reps: number,
  order: number,
  weight?: NumericString,
  unit?: WeightUnit
}

/** The first day an exercise was done on another machine: the same number means something else from then on. */
export type MachineChange = {
  _id: UUID,
  exercise_id: ExerciseId,
  date: DateString
}

/** One day of the active plan: its exercises in order. */
export type PlannedDay = {
  date: DateString,
  week: number,
  kind: DayKind,
  exercises?: PlannedExercise[],
  /** What it's mostly for, where that's known. */
  focus?: WorkoutFocus,
  /** From a plan that was made up, to try the screens with. */
  isExample?: true
}

export type WorkoutFocusArea = 'legs' | 'glutes' | 'chest' | 'back' | 'shoulders' | 'arms' | 'core'

/** One or two areas, or a half of the body, or all of it. The app has the words. */
export type WorkoutFocus = [WorkoutFocusArea, WorkoutFocusArea?] | 'upper' | 'lower' | 'full'
