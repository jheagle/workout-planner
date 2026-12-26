import type { LoggedLine } from '../../../../core/src/logging/types'
import { showWeight } from '../../../../core/src/units/showWeight'
import type { WeightUnit } from '../../../../core/src/units/types'
import { t } from '../../text/t'
import { withWeight } from '../../text/withWeight'
import { MOST_LEFT } from '../mostLeft'

/**
 * One logged line, its weight in the viewer's unit and, when it was lifted in the other, that in brackets:
 * "3 x 10 at 68 kg (150 lbs)". Bodyweight: "2 x 8". A hold: "2 x 45 seconds". With reps in reserve: "2 x 8 · 1 left".
 * @param line - The line.
 * @param preferredUnit - The viewer's unit.
 */
export const formatLine = ({ sets = 1, reps, seconds, rir, weight }: LoggedLine, preferredUnit: WeightUnit): string => {
  const shown = showWeight(weight, preferredUnit)
  const line = seconds === undefined
    ? t('line.reps', { sets, reps: reps ?? '?' })
    : t('line.seconds', { sets, seconds })
  const withLoad = shown ? withWeight(line, shown) : line
  return rir === undefined ? withLoad : t(rir >= MOST_LEFT ? 'line.withLeftOrMore' : 'line.withLeft', { line: withLoad, left: rir })
}
