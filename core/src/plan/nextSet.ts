import { countSets } from '../logging/countSets.ts'
import { isSameSet } from '../logging/isSameSet.ts'
import { oneSet } from '../logging/oneSet.ts'
import type { LoggedLine } from '../logging/types.ts'
import type { ExerciseToDo } from './exercisesToDo.ts'

/**
 * The next set of an exercise to do, as the line to log: what it should be, or once a set was done another way, the
 * same as that one.
 * @param exercise - The exercise and its lines to do.
 * @param done - What was done of it today, in the order it was logged.
 */
export const nextSet = ({ lines }: ExerciseToDo, done: readonly LoggedLine[]): LoggedLine => {
  const sets = lines.flatMap(line => Array.from({ length: countSets([line]) }, () => oneSet(line)))
  const last = done.at(-1)
  const at = countSets(done)
  const before = sets[at - 1]
  const next = sets[at]
  if (!last) return next ?? { sets: 1, weight: null }
  return next && before && isSameSet(oneSet(last), before) ? next : oneSet(last)
}
