/** Money put aside for a request that's on its way, in the month it counts in. */
export type Reservation = {
  /** The month's first day: 2026-12-01. */
  month: string,
  /** In millionths of a dollar. */
  micros: number
}

/** Whose cap has no room left. */
export type FullCap = 'account' | 'app'
