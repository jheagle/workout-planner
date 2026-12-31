import type { Pool } from 'pg'
import { mostCost } from '../../../core/src/planner/model/mostCost.ts'
import { PlanModelError } from '../../../core/src/planner/model/PlanModelError.ts'
import type { PlanPrompt, PlanReply } from '../../../core/src/planner/model/types.ts'
import { usageCost } from '../../../core/src/planner/model/usageCost.ts'
import { planSchema } from '../../../core/src/planner/planSchema.ts'
import type { UUID } from '../../../core/src/records/types.ts'
import { reserveCost } from './reserveCost.ts'
import { settleCost } from './settleCost.ts'
import type { FullCap, PlanModel } from './types.ts'

/**
 * Ask a model for a plan, when there's room for its cost, and count what it cost.
 * @param pool - Connections as a member of sync_app.
 * @param account - Who asks.
 * @param model - Who's asked.
 * @param prompt - The conversation so far.
 * @param promptTokens - At most how many tokens that is.
 * @param signal - Stops it. Then nobody knows the cost, so all that was put aside counts.
 * @returns The cap that has no room, or the reply on its way. Its own promise, so a caller can answer that it has started.
 */
export const askModel = async (
  pool: Pool, account: UUID, model: PlanModel, prompt: PlanPrompt, promptTokens: number, signal: AbortSignal
): Promise<FullCap | { reply: Promise<PlanReply> }> => {
  const reserved = await reserveCost(pool, account, mostCost(model.name, promptTokens, model.maxTokens))
  if (typeof reserved === 'string') return reserved
  const propose = async (): Promise<PlanReply> => {
    let cost: number | null = null
    try {
      const reply = await model.propose({ ...prompt, messages: [...prompt.messages], schema: planSchema, signal })
      cost = usageCost(reply.usage, reply.model)
      return reply
    } catch (error) {
      if (error instanceof PlanModelError && error.usage) cost = usageCost(error.usage, error.model ?? model.name)
      throw error
    } finally {
      await settleCost(pool, account, reserved, cost)
    }
  }
  return { reply: propose() }
}
