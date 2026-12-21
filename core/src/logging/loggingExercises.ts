import type { Exercise, Workout } from '../records/types.ts'
import { lastSessions } from './lastSessions.ts'
import type { LoggingExercise } from './types.ts'

/**
 * What the logging screen needs to work with no connection: every exercise by name, each with its last session.
 * Notes and descriptions are left out: the screen doesn't show them.
 * @param exercises - every exercise
 * @param workouts - every logged workout
 * @returns the exercises in name order
 */
export const loggingExercises = (exercises: Exercise[], workouts: Workout[]): LoggingExercise[] => {
  const sessions = lastSessions(workouts)
  return exercises
    .map(({ _id, name }) => {
      const lastSession = sessions.get(_id)
      return lastSession ? { _id, name, lastSession } : { _id, name }
    })
    .toSorted((a, b) => a.name.localeCompare(b.name, 'en'))
}
