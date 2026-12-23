import type { BodyWeight } from '../records/types.ts'
import { convertWeight } from '../units/convertWeight.ts'
import type { WeightUnit } from '../units/types.ts'
import type { ProgressPoint } from './types.ts'

/**
 * The weigh-ins as a series, in date order and one unit. Rows whose weight isn't a number above 0 are left out.
 * @param bodyWeights - body_weights rows, in any order
 * @param unit - the unit to give them in
 */
export const bodyWeightPoints = (bodyWeights: BodyWeight[], unit: WeightUnit): ProgressPoint[] => bodyWeights
  .map(row => ({ date: row.date, amount: convertWeight(Number(row.weight), row.unit, unit) }))
  .filter(({ amount }) => amount > 0)
  .toSorted((a, b) => a.date.localeCompare(b.date))
