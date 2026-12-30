import type { Phase } from '../gym/types.ts'

/**
 * How fast strength can climb in each phase: gainPerWeek is how much the estimated max can grow in a week (to judge a goal),
 * maxJump how much a lift's top weight may rise from one week to the next. Starting points, to tune from real history
 * (WP-12).
 */
export const PHASE_PACE: Record<Phase, { gainPerWeek: number, maxJump: number }> = {
  bulk: { gainPerWeek: 0.025, maxJump: 0.1 },
  maintain: { gainPerWeek: 0.02, maxJump: 0.1 },
  cut: { gainPerWeek: 0.005, maxJump: 0.05 }
}
