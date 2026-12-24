import type { LoggedLine } from '../logging/types.ts'
import type { PlannedExercise } from '../records/types.ts'
import { workoutWeight } from '../units/workoutWeight.ts'

/** A planned exercise as the line to log when it's done as planned. */
export const plannedLine = (exercise: PlannedExercise): LoggedLine => ({ sets: exercise.sets, reps: exercise.reps, weight: workoutWeight(exercise) })
