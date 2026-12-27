import type { DateString } from '../dates/types.ts'
import type { EquipmentId, Exercise, ExerciseId, MuscleByExercise, WorkoutId } from '../records/types.ts'
import type { WorkoutType } from '../records/workoutTypes.ts'
import type { Weight, WeightUnit } from '../units/types.ts'

/** One line of a workout: '3 x 10 at 50 lbs', or a timed hold. */
export type LoggedLine = {
  sets?: number,
  reps?: number,
  seconds?: number,
  /** Reps in reserve: how many more were possible. 0 is to failure; left out when it wasn't said */
  rir?: number,
  /** null for bodyweight and holds */
  weight: Weight
}

/** A line as it's typed in the form: text, until it's read. */
export type LineFields = {
  weight: string,
  unit: WeightUnit,
  sets: string,
  /** Reps, or seconds when it's a timed hold */
  count: string,
  timed: boolean,
  /** Reps in reserve, picked and not typed. Never filled in from last time: it's about the set just done */
  rir?: number | undefined
}

/** Every line of one exercise on the last day it was done, in the order they were logged. */
export type LastSession = {
  date: DateString,
  lines: LoggedLine[]
}

/** An exercise as the logging screen needs it. One never done has no lastSession. */
export type LoggingExercise = {
  _id: ExerciseId,
  name: string,
  /** The muscles it works, where they're known. */
  muscles?: MuscleByExercise[],
  /** What it's done with, where that's known. Empty when it needs nothing. */
  equipment?: EquipmentId[],
  /** More to find it by than its name, from searchWords(). */
  searchWords?: string,
  lastSession?: LastSession
}

/** One line as the form logs it: what was done, of which exercise, on which day. */
export type LoggedEntry = LoggedLine & {
  exercise_id: ExerciseId,
  date: DateString,
  type: WorkoutType,
  /** The planned exercise this was done in place of. */
  instead_of?: ExerciseId
}

/** An entry kept on the phone. It keeps its _id in the database, so importing it twice adds it once. */
export type SavedEntry = LoggedEntry & {
  _id: WorkoutId,
  /** Counts up with every save, over all days. */
  order: number,
  /** When it was first saved, in UTC (ISO 8601). A day can hold several sessions, and only the time tells them apart. */
  saved_at: string
}

/** An exercise the user added, as it's copied off the phone with the entries. */
export type OwnExercise = Pick<Exercise, '_id' | 'name' | 'muscles'>

/** What the text copied off the phone holds. */
export type CopiedEntries = { entries: SavedEntry[], exercises: OwnExercise[] }
