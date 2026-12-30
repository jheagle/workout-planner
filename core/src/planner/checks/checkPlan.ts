import type { PlanContext } from '../types.ts'
import { checkPlanByRule } from './checkPlanByRule.ts'
import type { PlanError } from './types.ts'

/**
 * Everything wrong with a plan, or nothing. The model proposes and this decides. Each error names its field and what's wrong
 * with it, so the model can get the list back and fix them all in one go.
 */
export const checkPlan = (plan: unknown, context: PlanContext): PlanError[] => Object.values(checkPlanByRule(plan, context)).flat()
