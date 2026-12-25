import type { LoggedLine } from '../../../../core/src/logging/types'
import { showWeight } from '../../../../core/src/units/showWeight'
import type { WeightUnit } from '../../../../core/src/units/types'
import { t } from '../../text/t'
import { withWeight } from '../../text/withWeight'

/**
 * One logged line, its weight in the viewer's unit and, when it was lifted in the other, that in brackets:
 * "3 x 10 at 68 kg (150 lbs)". Bodyweight: "2 x 8". A hold: "2 x 45 seconds".
 * @param line - The line.
 * @param preferredUnit - The viewer's unit.
 */
export const formatLine = ({ sets = 1, reps, seconds, weight }: LoggedLine, preferredUnit: WeightUnit): string => {
  const shown = showWeight(weight, preferredUnit)
  const line = seconds === undefined
    ? t('line.reps', { sets, reps: reps ?? '?' })
    : t('line.seconds', { sets, seconds })
  return shown ? withWeight(line, shown) : line
}
