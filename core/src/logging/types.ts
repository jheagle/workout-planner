import type { DateString } from '../dates/types.ts'
import type { ExerciseId } from '../records/types.ts'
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
