import type { SetWeight } from '../../../core/src/gym/types'
import { t } from '../text/t'

/** A weight as it was typed: 82.25 stays 82.25. */
export const weightText = ({ amount, unit }: SetWeight): string => `${String(amount)} ${t(`units.${unit}`)}`
