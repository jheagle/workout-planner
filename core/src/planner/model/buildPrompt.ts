import { planRequest } from '../planRequest.ts'
import type { PlanContext } from '../types.ts'
import { requestPrompt } from './requestPrompt.ts'
import type { PlanPrompt } from './types.ts'

/** The first message for a plan: the context cut down to the fields a request may have (planRequest). */
export const buildPrompt = (context: PlanContext): PlanPrompt => requestPrompt(planRequest(context))
