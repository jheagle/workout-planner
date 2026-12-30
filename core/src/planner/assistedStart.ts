import { isAssisted } from '../gym/isAssisted.ts'
import { roundToEquipment } from '../gym/roundToEquipment.ts'
import { STEP_ROOM } from '../gym/stepRoom.ts'
import type { LoadSteps, SetWeight } from '../gym/types.ts'
import { estimateMax } from '../progress/estimateMax.ts'
import { convertWeight } from '../units/convertWeight.ts'
import type { StartingPoint } from './types.ts'

/** Hard sets of about this many reps. */
const START_REPS = 8

/**
 * Where an assisted exercise starts: the counterweight for about 8 hard reps, from the person's bodyweight and their rep max
 * on the exercise it helps with. R reps at bodyweight are a one-rep max of BW x (1 + R / 30) (Epley), r reps need that
 * divided by (1 + r / 30), and the machine makes up the rest. Rounded to more help, never below its least.
 * @param bodyweight
 * @param repMax - on the unassisted exercise
 * @param load - the assisted machine
 * @returns null without a bodyweight or a rep max
 */
export const assistedStart = (bodyweight: SetWeight | null, repMax: number | undefined, load: LoadSteps): StartingPoint | null => {
  if (!bodyweight || !repMax || !isAssisted(load)) return null
  const { unit, min, step, max } = load
  const body = convertWeight(bodyweight.amount, bodyweight.unit, unit)
  const help = body - estimateMax(body, repMax) / estimateMax(1, START_REPS)
  const nearest = roundToEquipment({ amount: Math.max(help, min), unit }, load).amount
  const isAtMost = max !== undefined && nearest + step > max
  const amount = nearest < help - STEP_ROOM && !isAtMost ? nearest + step : nearest
  return { reps: START_REPS, weight: { amount, unit } }
}
