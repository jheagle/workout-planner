import type { PlanError } from '../../../../core/src/planner/checks/types'
import { askServer, postToServer } from '../sync/askServer'

/** Where a plan request is, as the server says it (sync/README.md). */
export type PlanState =
  | { status: 'none' }
  | { status: 'working', id: string, round: number }
  | { status: 'made', id: string, round: number, plan: unknown }
  | { status: 'failed', id: string, round: number, reason: string }

/**
 * The server's planner. Who asks comes from the sign-in's cookie.
 * @param address - Of the sync server, without a slash at the end.
 */
export const planServer = (address: string) => ({
  ask: (request: object): Promise<PlanState> => postToServer(`${address}/plans`, { request }) as Promise<PlanState>,
  look: (): Promise<PlanState> => askServer(`${address}/plans`) as Promise<PlanState>,
  /** Say what's wrong with a round's plan, to have a better one made. */
  reject: (id: string, round: number, errors: PlanError[]): Promise<PlanState> =>
    postToServer(`${address}/plans/errors`, { id, round, errors }) as Promise<PlanState>,
  /** The plan is here, or nobody waits for it. This goes on when the page closes. */
  forget: async (id: string): Promise<void> => {
    await askServer(`${address}/plans?id=${encodeURIComponent(id)}`, { method: 'DELETE', keepalive: true })
  }
})
