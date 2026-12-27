import type { LoggedLine } from './types.ts'

/** Whether two lines are the same but for how many sets, so they can be one line: '3 x 8' and not three times '1 x 8'. */
export const isSameSet = (one: LoggedLine, other: LoggedLine): boolean =>
  one.reps === other.reps &&
  one.seconds === other.seconds &&
  one.rir === other.rir &&
  one.weight?.amount === other.weight?.amount &&
  one.weight?.unit === other.weight?.unit
