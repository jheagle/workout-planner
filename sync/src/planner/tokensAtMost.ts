import type { ModelUsage } from '../../../core/src/planner/model/types.ts'

/**
 * At most how many tokens the next prompt has: those of the last request and its reply, which the model counted, and each byte
 * that's new as one.
 * @param usage - Of the last reply, or null for a first request.
 * @param added - What's new since.
 */
export const tokensAtMost = (usage: ModelUsage | null, added: unknown): number => {
  const counted: Record<string, unknown> = { ...usage }
  return ['input_tokens', 'cache_creation_input_tokens', 'cache_read_input_tokens', 'output_tokens']
    .reduce((total, name) => total + (typeof counted[name] === 'number' ? counted[name] : 0), Buffer.byteLength(JSON.stringify(added)))
}
