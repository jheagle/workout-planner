/**
 * The plan generator: the model proposes, code checks. Build the context, check the goal (an unrealistic goal never
 * reaches the model), ask for a plan, check it, and when it breaks rules send the exact errors back for one fix
 * round. The result says what happened in every round, for the evals and for showing why a plan was refused.
 * LJS-2, 2026-11-27.
 * @module generatePlan
 */

import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { checkGoal } from '#core/planner/checks/checkGoal.ts'
import { hideNames } from '#core/planner/hideNames.ts'
import { buildPrompt } from '#core/planner/model/buildPrompt.ts'
import { fixMessage } from '#core/planner/model/fixMessage.ts'
import { planSchema } from '#core/planner/planSchema.ts'
import { checkPlan } from '#core/planner/checks/checkPlan.ts'
import { fromMonday } from './fromMonday.js'

/**
 * @typedef {Object} PlanRound
 * @property {(Plan|null)} plan - null when the reply wasn't JSON, or when the call failed
 * @property {PlanError[]} errors
 * @property {(Object|null)} usage - the tokens it cost (a reply cut off at the limit still costs them)
 * @property {string} model
 * @property {string} [failed] - the call gave no plan: 'refusal', 'max_tokens' or 'request'
 * @property {boolean} [fallback] - asked of the fallback model
 */

/**
 * @typedef {Object} PlanResult
 * @property {string} status - 'ok' (the plan passes every check), 'failed' (still errors after the fix rounds),
 * 'goal-rejected' (the goal can't be planned; no model call) or 'model-error' (the model gave no plan: it declined, ran
 * out of room, or the request failed; the rounds before it are kept)
 * @property {(Plan|null)} plan - the last plan the model gave
 * @property {PlanError[]} errors - what's still wrong (none when ok)
 * @property {PlanRound[]} rounds - every call, failed ones included, the fallback's after the first model's
 * @property {PlanContext} context
 * @property {string} [reason] - with 'model-error': 'refusal', 'max_tokens' or 'request'
 * @property {{status: string, reason: (string|undefined)}} [fellBack] - the first model's outcome, when the fallback
 * model was asked
 */

/**
 * One model's try: the first request and up to `fixRounds` fix rounds. Every call goes into `rounds`.
 * @returns {Promise<{status: string, reason: (string|undefined), plan: (Plan|null), errors: PlanError[]}>}
 */
const attempt = async ({ model, context, fixRounds, rounds, fallback }) => {
  const { system, messages } = buildPrompt(context)
  const mine = []
  const record = round => {
    const marked = fallback ? { ...round, fallback: true } : round
    mine.push(marked)
    rounds.push(marked)
  }
  const lastPlan = () => [...mine].reverse().find(round => round.plan)?.plan ?? null
  for (let round = 0; round <= fixRounds; round++) {
    let reply
    try {
      reply = await model.propose({ system, messages, schema: planSchema })
    } catch (error) {
      // Kept as a round: a reply cut off at the limit still cost its tokens, and the earlier rounds stay
      const errors = [{ path: '', message: error.message }]
      const reason = error.reason || 'request'
      record({ plan: null, errors, usage: error.usage || null, model: error.model || model.name, failed: reason })
      return { status: 'model-error', reason, plan: lastPlan(), errors }
    }
    const errorsIn = checked => reply.plan ? checkPlan(reply.plan, checked) : [{ path: '', message: 'the reply was not a JSON plan' }]
    const errors = errorsIn(context)
    record({ plan: reply.plan, errors, usage: reply.usage, model: reply.model })
    if (!errors.length) return { status: 'ok', plan: reply.plan, errors }
    // The reply goes back exactly as it came (thinking blocks included), then the errors, without the person's own names
    if (round < fixRounds) messages.push({ role: 'assistant', content: reply.content }, fixMessage(errorsIn(hideNames(context))))
  }
  const last = mine[mine.length - 1]
  return { status: 'failed', plan: last.plan, errors: last.errors }
}

/**
 * A plan for one goal. With a fallback model, a first model that gives no passing plan (it runs out of room,
 * declines, or still breaks rules after the fix round) hands the goal to the fallback, which starts fresh: a cheap
 * model first, a stronger one only when needed.
 * @param {Object} options
 * @param {Goal} options.goal
 * @param {GymProfile} options.profile
 * @param {PlanRows} options.rows
 * @param {{name: string, propose: Function}} options.model - see planModel.js
 * @param {{name: string, propose: Function}} [options.fallback] - asked when the model gives no passing plan
 * @param {Date} [options.today]
 * @param {number} [options.fixRounds] - how many times errors go back to a model (default 1)
 * @returns {Promise<PlanResult>}
 */
export const generatePlan = async ({ goal, profile, rows, model, fallback = null, today = new Date(), fixRounds = 1 }) => {
  const context = buildPlanContext({ goal: fromMonday(goal, today), profile, rows, today })
  const goalErrors = checkGoal(goal, context)
  if (goalErrors.length) return { status: 'goal-rejected', plan: null, errors: goalErrors, rounds: [], context }

  const rounds = []
  const first = await attempt({ model, context, fixRounds, rounds, fallback: false })
  if (first.status === 'ok' || !fallback) return { ...withoutEmpty(first), rounds, context }
  const second = await attempt({ model: fallback, context, fixRounds, rounds, fallback: true })
  return { ...withoutEmpty(second), rounds, context, fellBack: withoutEmpty({ status: first.status, reason: first.reason }) }
}

// Leaves out reason when there is none
const withoutEmpty = result => Object.fromEntries(Object.entries(result).filter(([, value]) => value !== undefined))
