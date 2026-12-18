/**
 * Weights in kg or lbs, and timed holds. A workout stores its weight as entered, in the unit the equipment shows
 * (`weight` as decimal text, since json-fs-query has no decimal type, and `unit`), and every weight is shown in the
 * viewer's preferred unit, with the entered value kept alongside. Holds are whole `seconds`. WP-8, 2026-11-26: most
 * gym equipment here is in lbs, while Joshua thinks in kg.
 * @module units
 */

/** One pound in kilograms (exact, by definition). */
export const KG_PER_LB = 0.45359237

/** The units a weight can be in. */
export const WEIGHT_UNITS = ['kg', 'lbs']

/**
 * A weight in another unit, unrounded.
 * @param {number} amount
 * @param {string} from - 'kg' or 'lbs'
 * @param {string} to - 'kg' or 'lbs'
 * @returns {number}
 */
export const convertWeight = (amount: number, from: string, to: string): number => {
  if (from === to) return amount
  return from === 'lbs' ? amount * KG_PER_LB : amount / KG_PER_LB
}
