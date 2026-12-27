import type { LoggedLine } from './types.ts'

/** One set of a line, without the reps in reserve: those are about the set that was done, not one to do. */
export const oneSet = ({ reps, seconds, weight }: LoggedLine): LoggedLine => ({
  sets: 1,
  ...(reps === undefined ? {} : { reps }),
  ...(seconds === undefined ? {} : { seconds }),
  weight
})
