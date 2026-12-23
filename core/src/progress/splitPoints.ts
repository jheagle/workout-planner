import type { DateString } from '../dates/types.ts'
import type { ProgressPoint } from './types.ts'

/**
 * A series cut in pieces: a new piece starts on each of these days. A piece without points is left out.
 * @param points - in date order
 * @param starts - the first day of each new piece, in any order
 */
export const splitPoints = (points: ProgressPoint[], starts: DateString[]): ProgressPoint[][] => {
  const edges = starts.toSorted()
  return [...edges, undefined]
    .map((end, at) => {
      const start = edges[at - 1]
      return points.filter(({ date }) => (start === undefined || date >= start) && (end === undefined || date < end))
    })
    .filter(piece => piece.length > 0)
}
