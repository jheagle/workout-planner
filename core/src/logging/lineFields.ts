import type { WeightUnit } from '../units/types.ts'
import type { LineFields, LoggedLine } from './types.ts'

/**
 * A line as the form's fields. With no line, one set and the rest empty.
 * @param line - The line to start from.
 * @param unit - The unit when the line has no weight.
 */
export const lineFields = (line: LoggedLine | undefined, unit: WeightUnit): LineFields => ({
  weight: line?.weight ? String(line.weight.amount) : '',
  unit: line?.weight?.unit ?? unit,
  sets: String(line?.sets ?? 1),
  count: String(line?.seconds ?? line?.reps ?? ''),
  timed: line?.seconds !== undefined
})
