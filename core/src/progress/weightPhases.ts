import type { ProgressPoint, WeightPhase } from './types.ts'

/**
 * The cuts and bulks in a body weight trend, found from its turning points: a phase ends at its highest (or lowest)
 * point once the weight has moved back by `change` of itself. Smaller moves stay part of the phase they are in.
 * @param trend - smoothed body weight, in date order (smoothPoints): day to day weight moves too much
 * @param change - how far the weight has to move to count, as a share of it (0.015 is 1.5%)
 * @returns the phases in order, each starting where the last one ended; none when the weight never moved that far
 */
export const weightPhases = (trend: ProgressPoint[], change: number): WeightPhase[] => {
  const phases: WeightPhase[] = []
  let [low] = trend
  let high = low
  let kind: WeightPhase['kind'] | null = null
  let from = low
  if (!low || !high || !from) return phases
  for (const point of trend) {
    if (point.amount > high.amount) high = point
    if (point.amount < low.amount) low = point
    if (kind !== 'bulk' && point.amount >= low.amount * (1 + change)) {
      // Up from the lowest point: a cut ended there, if there was one
      if (kind === 'cut') phases.push({ kind, from: from.date, to: low.date })
      from = low
      high = point
      kind = 'bulk'
    } else if (kind !== 'cut' && point.amount <= high.amount * (1 - change)) {
      if (kind === 'bulk') phases.push({ kind, from: from.date, to: high.date })
      from = high
      low = point
      kind = 'cut'
    }
  }
  const last = trend.at(-1)
  if (kind && last) phases.push({ kind, from: from.date, to: last.date })
  return phases
}
