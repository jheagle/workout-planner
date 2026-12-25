import type { ShowWeightResult } from '../../../core/src/units/showWeight'
import { t } from './t'

/**
 * A line with its weight after it, and the weight as it was entered in brackets when that was in the other unit:
 * "3 x 10 at 68 kg (150 lbs)".
 * @param line - The line without its weight.
 * @param weight - From showWeight.
 */
export const withWeight = (line: string, { text, entered }: NonNullable<ShowWeightResult>): string =>
  t('line.withWeight', { line, weight: entered ? t('line.bothWeights', { shown: text, entered }) : text })
