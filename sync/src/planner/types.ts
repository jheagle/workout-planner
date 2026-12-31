import type { PlanError } from '../../../core/src/planner/checks/types.ts'
import type { PlanModelReason } from '../../../core/src/planner/model/PlanModelError.ts'
import type { PlanPrompt, PlanReply } from '../../../core/src/planner/model/types.ts'
import type { UUID } from '../../../core/src/records/types.ts'

/** Money put aside for a request that's on its way, in the month it counts in. */
export type Reservation = {
  /** The month's first day: 2026-12-01. */
  month: string,
  /** In millionths of a dollar. */
  micros: number
}

/** Whose cap has no room left. */
export type FullCap = 'account' | 'app'

/** A model that writes plans. */
export type PlanModel = {
  /** As in PRICES. */
  name: string,
  /** The room for a reply, thinking included. */
  maxTokens: number,
  /**
   * Ask it.
   * @throws {PlanModelError} When it gives no plan, with what that cost: no tokens ({}) when it never started, and null when nobody
   * knows. Then all that was put aside counts.
   */
  propose: (prompt: PlanPrompt & { schema: object, signal: AbortSignal }) => Promise<PlanReply>
}

/** Why there's no plan: the model declined, ran out of room or couldn't be reached, no plan passed the checks, or a cap is full. */
export type PlanFailure = PlanModelReason | 'checks' | 'cap'

/** Where an account's plan request is. The round counts the plans it was shown, so what's wrong is never about another one. */
export type PlanState =
  | { status: 'none' }
  | { status: 'working', id: UUID, round: number }
  | { status: 'made', id: UUID, round: number, plan: unknown }
  | { status: 'failed', id: UUID, round: number, reason: PlanFailure }

export type Planner = {
  /** Start on a plan. Refused when one is being made, or a limit is reached. */
  ask: (account: UUID, request: object) => Promise<PlanState>,
  look: (account: UUID) => PlanState,
  /** Say what's wrong with the plan of a round. Then a better one is made, or it fails. */
  reject: (account: UUID, id: UUID, round: number, errors: PlanError[]) => PlanState,
  /** Forget it. Without an id, whatever there is. */
  forget: (account: UUID, id?: string) => void,
  /** Forget all, and stop what's being made. */
  stop: () => void
}
