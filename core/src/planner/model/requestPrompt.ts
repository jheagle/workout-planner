import { planInstructions } from './planInstructions.ts'
import type { PlanPrompt } from './types.ts'

/**
 * The first message for a plan request: the instructions, and the request. It's the same in both rounds, so it's marked for the
 * prompt cache.
 * @param request - What planRequest gives, on the device or as the server read it.
 */
export const requestPrompt = (request: object): PlanPrompt => ({
  system: planInstructions(),
  messages: [{
    role: 'user',
    content: [
      { type: 'text', text: `Context:\n${JSON.stringify(request)}`, cache_control: { type: 'ephemeral' } },
      { type: 'text', text: 'Write the plan.' }
    ]
  }]
})
