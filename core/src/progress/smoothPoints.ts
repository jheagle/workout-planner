import { daysBetween } from './daysBetween.ts'
import type { ProgressPoint } from './types.ts'

/**
 * The trend of a series: each point becomes the average of the points up to `days` days before and after it. One odd
 * day hardly moves it, and gaps in the log don't matter.
 * @param points - in date order
 * @param days - how far to look each way
 * @returns as many points, on the same dates
 */
export const smoothPoints = (points: ProgressPoint[], days: number): ProgressPoint[] => {
  let start = 0
  let end = 0
  let total = 0
  return points.map(({ date }) => {
    // Both edges only move forward, so a long history is read once
    for (let next = points[end]; next && daysBetween(date, next.date) <= days; next = points[end]) {
      total += next.amount
      end += 1
    }
    for (let first = points[start]; first && daysBetween(first.date, date) > days; first = points[start]) {
      total -= first.amount
      start += 1
    }
    return { date, amount: total / (end - start) }
  })
}
