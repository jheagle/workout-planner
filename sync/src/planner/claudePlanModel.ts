import Anthropic from '@anthropic-ai/sdk'
import { PlanModelError } from '../../../core/src/planner/model/PlanModelError.ts'
import { readReply } from '../../../core/src/planner/model/readReply.ts'
import { neverSent } from './neverSent.ts'
import type { PlanModel } from './types.ts'

type Messages = Anthropic.Beta.Messages.MessageCreateParams['messages']

export type ClaudeOptions = {
  /** As in PRICES. */
  model: string,
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max',
  /**
   * Whether the API may ask another model when this one declines by mistake. Haiku has no such fallback: there the planner's next
   * model does that.
   */
  canFallBack: boolean,
  /** The room for a reply, thinking included. */
  maxTokens?: number
}

/**
 * Claude as a plan model. The generator's scripts have one of their own (assets/js/plan/planModel.js), with progress and batches,
 * which the server doesn't need.
 * @param client - Signed in with our key.
 * @param options
 */
export const claudePlanModel = (client: Anthropic, { model, effort, canFallBack, maxTokens = 64_000 }: ClaudeOptions): PlanModel => ({
  name: model,
  maxTokens,
  propose: async ({ system, messages, schema, signal }) => {
    try {
      const stream = client.beta.messages.stream({
        model,
        max_tokens: maxTokens,
        output_config: { effort, format: { type: 'json_schema', schema: { ...schema } } },
        system,
        // Replies go back exactly as they came, so they're the API's own blocks
        messages: messages as Messages,
        ...canFallBack && { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
      }, { signal })
      const message = await stream.finalMessage()
      const details = message.stop_details
      return readReply({ ...message, stop_details: details && 'explanation' in details ? details : null }, maxTokens)
    } catch (error) {
      if (error instanceof PlanModelError) throw error
      // Without the API's own words: they can repeat what was sent
      throw new PlanModelError('request', 'the request failed', { usage: neverSent(error) ? {} : null })
    }
  }
})
