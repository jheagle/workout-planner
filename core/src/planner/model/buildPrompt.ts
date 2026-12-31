import { planRequest } from '../planRequest.ts'
import type { PlanContext } from '../types.ts'
import { planInstructions } from './planInstructions.ts'
import type { PlanPrompt } from './types.ts'

/**
 * The first request: the instructions, and the context cut down to the fields a request may have (planRequest). The context is
 * the same in both rounds, so it's marked for the prompt cache.
 */
export const buildPrompt = (context: PlanContext): PlanPrompt => ({
  system: planInstructions(),
  messages: [{
    role: 'user',
    content: [
      { type: 'text', text: `Context:\n${JSON.stringify(planRequest(context))}`, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Write the plan.' }
    ]
  }]
})
