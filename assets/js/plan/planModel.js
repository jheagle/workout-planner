/**
 * The model behind one small interface, so the generator, the tests and later the evals don't care which model it
 * is (Claude now; maybe a cheaper specialised model later, compared by the same evals). LJS-2, 2026-11-27.
 *
 * A plan model is `{name, propose({system, messages, schema})}`; `propose` resolves to
 * `{plan, content, usage, model}`: the parsed plan (null when the reply isn't JSON), the reply's content blocks
 * exactly as they came (the fix round sends them back unchanged), the token usage and the model that answered.
 * @module planModel
 */

/**
 * The models a plan is asked of, from the LJS-2 evals (2026-12-07): Haiku first (about $0.02 a plan, passes most on
 * the first round), Opus at medium effort when Haiku gives no passing plan (it sometimes thinks past the token
 * limit). Comparisons and costs on LJS-2.
 */
export const PLANNER = { model: 'claude-haiku-5-5', effort: 'high' }
export const PLANNER_FALLBACK = { model: 'claude-opus-5-5', effort: 'medium' }

/**
 * Why a model gave no plan: it declined, ran out of room, or the request failed.
 */
export class PlanModelError extends Error {
  /**
   * @param {string} reason - 'refusal', 'max_tokens' or 'request'
   * @param {string} message
   * @param {Object} [reply] - when the model did answer (a decline, a reply cut off): what it cost
   * @param {Object} [reply.usage] - the API's token usage
   * @param {string} [reply.model] - the model that answered
   */
  constructor (reason, message, { usage = null, model = null } = {}) {
    super(message)
    this.name = 'PlanModelError'
    this.reason = reason
    this.usage = usage
    this.model = model
  }
}

/**
 * The plan from a reply's text, or null when it isn't JSON.
 * @param {string} text
 * @returns {(Object|null)}
 */
const parsePlan = text => {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * Claude as a plan model: structured output with the plan's schema, streamed (a 12-week plan is long), with the
 * server-side fallback turned on so a mistaken safety decline is retried on another model instead of failing.
 * Needs credentials in the environment (ANTHROPIC_API_KEY); the SDK is loaded only when a plan is asked for.
 * @param {Object} [options]
 * @param {Object} [options.client] - an Anthropic client; injectable for tests
 * @param {string} [options.model]
 * @param {string} [options.effort] - 'low' to 'max'
 * @param {number} [options.maxTokens]
 * @param {Function} [options.onProgress] - called as the reply comes in, with `{phase, characters}`: phase 'sent'
 * (the request is out), 'thinking' or 'writing'; characters is how much of the plan has been written so far. A plan
 * takes minutes, so this is how a caller shows it is still working.
 * @returns {{name: string, propose: Function}}
 */
export const claudePlanModel = ({ client, model = 'claude-opus-5-5', effort = 'high', maxTokens = 64000, onProgress = () => {} } = {}) => {
  let anthropic = client
  return {
    name: model,
    propose: async ({ system, messages, schema }) => {
      if (!anthropic) {
        const { default: Anthropic } = await import('@anthropic-ai/sdk')
        anthropic = new Anthropic()
      }
      const stream = anthropic.beta.messages.stream({
        model,
        max_tokens: maxTokens,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        output_config: { effort, format: { type: 'json_schema', schema } },
        system,
        messages
      })
      let characters = 0
      onProgress({ phase: 'sent', characters })
      stream.on('streamEvent', event => {
        if (event.type !== 'content_block_start') return
        if (event.content_block.type === 'thinking') onProgress({ phase: 'thinking', characters })
        if (event.content_block.type === 'text') onProgress({ phase: 'writing', characters })
      })
      stream.on('text', delta => {
        characters += delta.length
        onProgress({ phase: 'writing', characters })
      })
      return readReply(await stream.finalMessage(), maxTokens)
    }
  }
}

/**
 * A finished reply as `propose` resolves it, or the PlanModelError for a decline or a reply cut off at the limit.
 * @param {Object} message - the API's message
 * @param {number} maxTokens
 * @returns {{plan: (Object|null), content: Array<Object>, usage: Object, model: string}}
 */
const readReply = (message, maxTokens) => {
  const spent = { usage: message.usage, model: message.model }
  if (message.stop_reason === 'refusal') {
    const details = message.stop_details || {}
    throw new PlanModelError('refusal', `the model declined${details.explanation ? `: ${details.explanation}` : ''}`, spent)
  }
  if (message.stop_reason === 'max_tokens') {
    throw new PlanModelError('max_tokens', `the plan didn't fit in ${maxTokens} tokens`, spent)
  }
  const text = message.content.filter(block => block.type === 'text').map(block => block.text).join('')
  return { plan: parsePlan(text), content: message.content, usage: message.usage, model: message.model }
}

/**
 * Claude through the Message Batches API: the same request at half the price, answered within minutes to hours
 * instead of as it's written. For the evals and other runs nobody waits on (a calibration plan overnight, WP-20).
 * Each `propose` sends a batch of one and polls until it ends, so several plans can run side by side. A batch can't
 * use the refusal fallback, so a mistaken decline fails the round ('refusal') instead of being retried.
 * @param {Object} [options]
 * @param {Object} [options.client] - an Anthropic client; injectable for tests
 * @param {string} [options.model]
 * @param {string} [options.effort]
 * @param {number} [options.maxTokens]
 * @param {number} [options.pollSeconds] - how long to wait between checks on the batch
 * @param {Function} [options.onProgress] - called with `{phase, characters}` like claudePlanModel's: 'sent' once
 * the batch is in, 'waiting' after each check that finds it still running
 * @param {Function} [options.wait] - waits the given milliseconds; injectable for tests
 * @returns {{name: string, batch: boolean, propose: Function}}
 */
export const batchPlanModel = ({
  client,
  model = 'claude-opus-5-5',
  effort = 'high',
  maxTokens = 64000,
  pollSeconds = 30,
  onProgress = () => {},
  wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds))
} = {}) => {
  let anthropic = client
  return {
    name: model,
    batch: true,
    propose: async ({ system, messages, schema }) => {
      if (!anthropic) {
        const { default: Anthropic } = await import('@anthropic-ai/sdk')
        anthropic = new Anthropic()
      }
      let batch
      try {
        batch = await anthropic.messages.batches.create({
          requests: [{
            custom_id: 'plan',
            params: { model, max_tokens: maxTokens, output_config: { effort, format: { type: 'json_schema', schema } }, system, messages }
          }]
        })
        onProgress({ phase: 'sent', characters: 0 })
        while (batch.processing_status !== 'ended') {
          await wait(pollSeconds * 1000)
          batch = await anthropic.messages.batches.retrieve(batch.id)
          onProgress({ phase: 'waiting', characters: 0 })
        }
      } catch (error) {
        throw new PlanModelError('request', `the batch request failed: ${error.message}`)
      }
      for await (const entry of await anthropic.messages.batches.results(batch.id)) {
        if (entry.custom_id !== 'plan') continue
        if (entry.result.type === 'succeeded') return readReply(entry.result.message, maxTokens)
        const detail = entry.result.type === 'errored' && entry.result.error && entry.result.error.error
          ? `: ${entry.result.error.error.message}`
          : ''
        throw new PlanModelError('request', `the batch request ${entry.result.type}${detail}`)
      }
      throw new PlanModelError('request', `batch ${batch.id} ended with no result`)
    }
  }
}

/**
 * A plan model that replies with the given plans in order, for tests and the evals' mocks. It records every
 * request it gets in `requests`.
 * @param {Array<(Object|string)>} replies - a plan, or a string for a reply that isn't JSON
 * @returns {{name: string, propose: Function, requests: Array<Object>}}
 */
export const fakePlanModel = replies => {
  const requests = []
  return {
    name: 'fake',
    requests,
    propose: async request => {
      requests.push({ ...request, messages: [...request.messages] })
      if (requests.length > replies.length) throw new PlanModelError('request', 'no more fake replies')
      const reply = replies[requests.length - 1]
      const text = typeof reply === 'string' ? reply : JSON.stringify(reply)
      return { plan: parsePlan(text), content: [{ type: 'text', text }], usage: { input_tokens: 0, output_tokens: 0 }, model: 'fake' }
    }
  }
}
