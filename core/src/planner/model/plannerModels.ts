/**
 * The models a plan is asked of, from the LJS-2 evals (2026-12-07): Haiku first (about $0.02 a plan, passes most on the first
 * round), then Opus at medium effort when Haiku gives no passing plan. Comparisons and costs are on LJS-2.
 */
export const PLANNER = { model: 'claude-haiku-5-5', effort: 'high' } as const
export const PLANNER_FALLBACK = { model: 'claude-opus-5-5', effort: 'medium' } as const
