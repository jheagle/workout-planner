import type { ModelUsage } from './types.ts'

/** It declined, ran out of room, or the request failed. */
export type PlanModelReason = 'refusal' | 'max_tokens' | 'request'

/** Why a model gave no plan. When it did answer (it declined, or was cut off), it says what that cost and which one it was. */
export class PlanModelError extends Error {
  readonly reason: PlanModelReason
  readonly usage: ModelUsage | null
  readonly model: string | null

  constructor (reason: PlanModelReason, message: string, { usage = null, model = null }: { usage?: ModelUsage | null, model?: string | null } = {}) {
    super(message)
    this.name = 'PlanModelError'
    this.reason = reason
    this.usage = usage
    this.model = model
  }
}
