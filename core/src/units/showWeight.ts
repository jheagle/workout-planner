<<<<<<< HEAD
import { convertWeight } from './convertWeight'
import { formatAmount } from './formatAmount'
import type { Weight, WeightUnit } from './types'
=======
import { convertWeight } from './convertWeight.ts'
import { formatAmount } from './formatAmount.ts'
import type { Weight, WeightUnit } from './types.ts'
>>>>>>> main

export type ShowWeightResult = {
  text: string,
  entered: string | null
} | null

/**
 * A weight shown in the viewer's unit: '81.6 kg'. When that isn't the unit it was entered in, `entered` is the
 * original ('180 lbs'), to show alongside.
 * @param {{amount: number, unit: string}|null} weight
 * @param {string} preferredUnit - 'kg' or 'lbs'
 * @returns {{text: string, entered: (string|null)}|null}
 */
export const showWeight = (weight: Weight, preferredUnit: WeightUnit): ShowWeightResult => {
  if (!weight) {
    return null
  }
  const entered = `${formatAmount(weight.amount)} ${weight.unit}`
  if (weight.unit === preferredUnit) {
    return { text: entered, entered: null }
  }
  return { text: `${formatAmount(convertWeight(weight.amount, weight.unit, preferredUnit))} ${preferredUnit}`, entered }
}
