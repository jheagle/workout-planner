import type { LoggedLine } from '../../../../core/src/logging/types'
import { showWeight } from '../../../../core/src/units/showWeight'
import type { WeightUnit } from '../../../../core/src/units/types'
import { t } from '../../text/t'
import { withWeight } from '../../text/withWeight'
import { MOST_LEFT } from '../mostLeft'

/**
 * One logged line, its weight in the viewer's unit and, when it was lifted in the other, that in brackets:
 * "3 x 10 at 68 kg (150 lbs)". Bodyweight: "2 x 8". A hold: "2 x 45 seconds". With reps in reserve: "2 x 8 · 1 rep in reserve".
 * @param line - The line.
 * @param preferredUnit - The viewer's unit.
 */
export const formatLine = (line: LoggedLine, preferredUnit: WeightUnit): string => {
  const { sets = 1, reps, seconds } = line
  return withDetails(seconds === undefined ? t('line.reps', { sets, reps: reps ?? '?' }) : t('line.seconds', { sets, seconds }), line, preferredUnit)
}

/**
 * One set, the same way but without how many: "10 reps at 68 kg (150 lbs)", "45 seconds".
 * @param line - The line it's a set of.
 * @param preferredUnit - The viewer's unit.
 */
export const formatSet = (line: LoggedLine, preferredUnit: WeightUnit): string => {
  const { reps, seconds } = line
  return withDetails(seconds === undefined ? t('line.setReps', { count: reps ?? '?' }) : t('line.setSeconds', { count: seconds }), line, preferredUnit)
}

/** With its weight, and the reps in reserve. */
const withDetails = (line: string, { weight, rir }: LoggedLine, preferredUnit: WeightUnit): string => {
  const shown = showWeight(weight, preferredUnit)
  const withLoad = shown ? withWeight(line, shown) : line
  return rir === undefined ? withLoad : t(rir >= MOST_LEFT ? 'line.withLeftOrMore' : 'line.withLeft', { line: withLoad, count: rir })
}
