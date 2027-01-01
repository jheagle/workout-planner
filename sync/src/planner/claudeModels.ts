import Anthropic from '@anthropic-ai/sdk'
import { PLANNER, PLANNER_FALLBACK } from '../../../core/src/planner/model/plannerModels.ts'
import { claudePlanModel } from './claudePlanModel.ts'
import type { PlanModel } from './types.ts'

/**
 * The models that write plans, the first one to ask first.
 * @param apiKey - Ours, only for this.
 */
export const claudeModels = (apiKey: string): PlanModel[] => {
  // Its own log could hold a part of a request
  const client = new Anthropic({ apiKey, logLevel: 'off' })
  return [
    claudePlanModel(client, { ...PLANNER, canFallBack: false }),
    claudePlanModel(client, { ...PLANNER_FALLBACK, canFallBack: true })
  ]
}
