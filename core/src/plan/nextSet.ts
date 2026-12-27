import type { LoggedLine } from '../logging/types.ts'
import type { PlannedExercise } from '../records/types.ts'
import { plannedLine } from './plannedLine.ts'

/**
 * The next set of a planned exercise, as the line to log: the same as the set before it, or as planned for the first.
 * Without the reps in reserve, which are about the set just done.
 * @param planned - The planned exercise.
 * @param lines - What was done for it today, in the order it was logged.
 */
export const nextSet = (planned: PlannedExercise, lines: readonly LoggedLine[]): LoggedLine => {
  const { reps, seconds, weight } = lines.at(-1) ?? plannedLine(planned)
  return {
    sets: 1,
    ...(reps === undefined ? {} : { reps }),
    ...(seconds === undefined ? {} : { seconds }),
    weight
  }
}
