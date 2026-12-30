import type { PlanContext } from '../types.ts'
import { isPlan } from './isPlan.ts'
import { layout } from './layout.ts'
import { PLAN_RULES } from './planRules.ts'
import type { PlanError } from './types.ts'

/**
 * What's wrong with a plan, by the rule that found it. Every rule is listed, also when it found nothing, so the evals can count
 * which ones a model breaks most. The plan can be anything a model replied.
 */
export const checkPlanByRule = (plan: unknown, context: PlanContext): Record<string, PlanError[]> => {
  if (!isPlan(plan)) return { hasPlanShape: [{ path: '', message: "it doesn't have the shape of a plan: weeks, with days, with exercises" }] }
  const planLayout = layout(plan, context)
  return Object.fromEntries(Object.entries(PLAN_RULES).map(([name, rule]) => [name, rule(planLayout, context)]))
}
