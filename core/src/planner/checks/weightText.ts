import type { SetWeight } from '../../gym/types.ts'
import { formatAmount } from '../../units/formatAmount.ts'

/** 182.5 lbs. In English and never translated: a model reads it too. */
export const weightText = ({ amount, unit }: SetWeight): string => `${formatAmount(amount)} ${unit}`
