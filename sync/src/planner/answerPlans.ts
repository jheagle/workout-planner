import type { IncomingMessage } from 'node:http'
import type { UUID } from '../../../core/src/records/types.ts'
import { readBody } from '../http/readBody.ts'
import { Refused } from '../http/Refused.ts'
import { fields } from './fields.ts'
import { limits } from './limits.ts'
import { readPlanErrors } from './readPlanErrors.ts'
import { readPlanRequest } from './readPlanRequest.ts'
import type { Planner, PlanState } from './types.ts'

const wrong = fields.shape({ id: fields.key, round: fields.whole(1, 100), errors: (value: unknown) => readPlanErrors(value) })
const asked = fields.shape({ request: readPlanRequest })

/**
 * Answer `/plans` and `/plans/errors`, for an account that's signed in.
 * @param planner - From createPlanner.
 * @param account - From the session, never from the request.
 * @param request - The request.
 * @param url - Its address.
 */
export const answerPlans = async (planner: Planner, account: UUID, request: IncomingMessage, { pathname, searchParams }: URL): Promise<PlanState> => {
  if (pathname === '/plans/errors') {
    if (request.method !== 'POST') throw new Refused(405, 'Only POST')
    const { id, round, errors } = wrong(await readBody(request, limits.body), 'body')
    return planner.reject(account, id as UUID, round, errors)
  }
  if (request.method === 'POST') return planner.ask(account, asked(await readBody(request, limits.body), 'body').request)
  if (request.method === 'GET') return planner.look(account)
  if (request.method !== 'DELETE') throw new Refused(405, 'Only GET, POST and DELETE')
  planner.forget(account, searchParams.get('id') ?? '')
  return planner.look(account)
}
