<<<<<<< HEAD
import type { Weight } from "./types"
=======
import type { Weight } from "./types.ts"
>>>>>>> main

type WeightEffortResult = {
  weight: Weight | null,
  seconds: number | null
}

/**
 * The old `weight_effort` text read as a weight or a hold: '180lbs', '2x40lbs' (two 40s: 80 lbs), '0:30', '2:00',
 * '30 seconds'. Anything else reads as neither.
 * @param {string} text
 * @returns {{weight: ({amount: number, unit: string}|null), seconds: (number|null)}}
 */
export const readWeightText = (text: string): WeightEffortResult => {
  const value = text.trim()
  const weight: RegExpMatchArray | null = value.match(/^(?:(\d+)\s*x\s*)?(\d+(?:\.\d+)?)\s*(lbs?|kgs?)$/i)
  if (weight) {
    const unit = /^kg/i.test(weight[3] ?? '') ? 'kg' : 'lbs'
    return { weight: { amount: Number(weight[2]) * Number(weight[1] || 1), unit }, seconds: null }
  }
  const clock: RegExpMatchArray | null = value.match(/^(\d+):(\d{2})$/)
  if (clock) {
    return { weight: null, seconds: Number(clock[1]) * 60 + Number(clock[2]) }
  }
  const seconds = value.match(/^(\d+)\s*(?:seconds?|secs?|s)$/i)
  if (seconds) {
    return { weight: null, seconds: Number(seconds[1]) }
  }
  return { weight: null, seconds: null }
}
