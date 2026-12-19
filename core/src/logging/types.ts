import type { DateString } from '../dates/types.ts'
import type { ExerciseId, WorkoutId } from '../records/types.ts'
import type { Weight } from '../units/types.ts'

/** One line of a workout: '3 x 10 at 50 lbs', or a timed hold. */
export type LoggedLine = {
  sets?: number,
  reps?: number,
  seconds?: number,
  /** null for bodyweight and holds */
  weight: Weight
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
  lastSession?: LastSession
}

/** One line as the form logs it: what was done, of which exercise, on which day. */
export type LoggedEntry = LoggedLine & {
  exercise_id: ExerciseId,
  date: DateString
}

/** An entry kept on the phone. The database gives it a new _id, so an import knows it again by exercise_id and saved_at. */
export type SavedEntry = LoggedEntry & {
  _id: WorkoutId,
  /** Counts up with every save, over all days. */
  order: number,
  /** When it was first saved, in UTC (ISO 8601). A day can hold several sessions, and only the time tells them apart. */
  saved_at: string
}
