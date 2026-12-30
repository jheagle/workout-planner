import type { DateString } from '../dates/types.ts'
import type { GymProfile } from '../gym/types.ts'
import type { BodyWeight } from '../records/types.ts'
import { convertWeight } from '../units/convertWeight.ts'
import { roundTenth } from '../utilities/roundTenth.ts'
import type { DatedBodyweight } from './types.ts'

/**
 * A person's bodyweight on a day: the last weigh-in on or before it, in the profile's unit. Without one, the profile's own
 * bodyweight, or null.
 * @param bodyWeights - in any order
 * @param profile
 * @param date
 */
export const bodyweightOn = (bodyWeights: BodyWeight[], profile: Pick<GymProfile, 'unit' | 'bodyweight'>, date: DateString): DatedBodyweight | null => {
  let last: BodyWeight | undefined
  for (const row of bodyWeights) {
    if (row.date <= date && (!last || row.date >= last.date)) last = row
  }
  if (last) return { amount: roundTenth(convertWeight(Number(last.weight), last.unit, profile.unit)), unit: profile.unit, date: last.date }
  return profile.bodyweight ? { ...profile.bodyweight, date: null } : null
}
