import { randomUUID } from 'node:crypto'
import type { Pool } from 'pg'
import type { PlanError } from '../../../core/src/planner/checks/types.ts'
import { fixMessage } from '../../../core/src/planner/model/fixMessage.ts'
import { PlanModelError } from '../../../core/src/planner/model/PlanModelError.ts'
import { requestPrompt } from '../../../core/src/planner/model/requestPrompt.ts'
import type { PlanPrompt, PlanReply } from '../../../core/src/planner/model/types.ts'
import { planSchema } from '../../../core/src/planner/planSchema.ts'
import type { UUID } from '../../../core/src/records/types.ts'
import { Refused } from '../http/Refused.ts'
import { askModel } from './askModel.ts'
import { countPlan } from './countPlan.ts'
import { nextPlanAt } from './nextPlanAt.ts'
import { tokensAtMost } from './tokensAtMost.ts'
import type { FullCap, Planner, PlanFailure, PlanModel, PlanState } from './types.ts'
import { uncountPlan } from './uncountPlan.ts'

/** The longest a model may take over one reply. */
const REPLY_MS = 20 * 60_000
/** The longest an answer waits to be fetched. */
const KEEP_MS = 60 * 60_000

type Ask = {
  id: UUID,
  account: UUID,
  first: PlanPrompt,
  /** The models that weren't asked yet, the one that's asked now first. */
  models: PlanModel[],
  /** The conversation with that one, and its last reply. */
  prompt: PlanPrompt,
  reply: PlanReply | null,
  /** Whether it was told what's wrong already. It gets one more try. */
  isFixing: boolean,
  state: Exclude<PlanState, { status: 'none' }>,
  timer?: NodeJS.Timeout
}

const nextMonth = (): Date => {
  const now = new Date()
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1))
}

/**
 * Makes plans for accounts, one at a time each. A plan takes minutes and a phone may close in between, so it goes on here and the
 * answer waits: in memory only, for an hour at most. The checks run on the phone, which says what's wrong. Each model gets two
 * tries, then the next one starts fresh.
 * @param pool - Connections as a member of sync_app.
 * @param models - The first one to ask, then those for when it gives no good plan.
 * @param report - Told about a failure that isn't the request's fault: a code, never what was sent.
 */
export const createPlanner = (pool: Pool, models: PlanModel[], report: (code: string) => void): Planner => {
  const asks = new Map<UUID, Ask>()
  const stopping = new AbortController()

  const isCurrent = (ask: Ask): boolean => asks.get(ask.account) === ask
  const remove = (ask: Ask): void => {
    clearTimeout(ask.timer)
    if (isCurrent(ask)) asks.delete(ask.account)
  }
  /** Answer, and forget it in an hour. One that's forgotten already isn't kept. */
  const settle = (ask: Ask, state: Ask['state']): void => {
    if (!isCurrent(ask)) return
    ask.state = state
    clearTimeout(ask.timer)
    ask.timer = setTimeout(() => { remove(ask) }, KEEP_MS).unref()
  }
  const fail = async (ask: Ask, reason: PlanFailure): Promise<void> => {
    const { id, account, state: { round } } = ask
    // Nothing good came of it, so it doesn't count
    if (round) await uncountPlan(pool, account, id)
    settle(ask, { status: 'failed', id, round, reason })
  }

  const start = (ask: Ask, model: PlanModel): ReturnType<typeof askModel> => {
    const tokens = ask.reply
      ? tokensAtMost(ask.reply.usage, ask.prompt.messages.at(-1))
      : tokensAtMost(null, { ...ask.prompt, planSchema })
    return askModel(pool, ask.account, model, ask.prompt, tokens, AbortSignal.any([stopping.signal, AbortSignal.timeout(REPLY_MS)]))
  }
  /** Ask the model that's next in line, after the start: here a full cap ends it. */
  const goOn = async (ask: Ask): Promise<void> => {
    // Stopped in the meantime: nothing more is paid for it
    if (!isCurrent(ask)) return
    const [model] = ask.models
    if (!model) throw new Error('no model left')
    const started = await start(ask, model)
    await (typeof started === 'string' ? fail(ask, 'cap') : follow(ask, started.reply))
  }
  const nextModel = async (ask: Ask, reason: PlanFailure): Promise<void> => {
    ask.models = ask.models.slice(1)
    if (!ask.models.length) {
      await fail(ask, reason)
      return
    }
    Object.assign(ask, { prompt: ask.first, reply: null, isFixing: false })
    await goOn(ask)
  }
  const improve = async (ask: Ask, errors: PlanError[]): Promise<void> => {
    if (ask.isFixing || !ask.reply) {
      await nextModel(ask, 'checks')
      return
    }
    ask.isFixing = true
    // The reply goes back exactly as it came, thinking included
    ask.prompt = { ...ask.prompt, messages: [...ask.prompt.messages, { role: 'assistant', content: ask.reply.content }, fixMessage(errors)] }
    await goOn(ask)
  }
  /** Wait for a reply, and do what comes after it. */
  const follow = async (ask: Ask, coming: Promise<PlanReply>): Promise<void> => {
    let reply: PlanReply
    try {
      reply = await coming
    } catch (error) {
      if (!(error instanceof PlanModelError)) throw error
      report(`plan ${error.reason}`)
      if (isCurrent(ask)) await nextModel(ask, error.reason)
      return
    }
    // Nobody waits for it any more. It's paid for, but it doesn't count as a plan
    if (!isCurrent(ask)) return
    ask.reply = reply
    if (reply.plan === null) {
      await improve(ask, [{ path: '', message: 'the reply was not a JSON plan' }])
      return
    }
    await countPlan(pool, ask.account, ask.id)
    if (!isCurrent(ask)) {
      // Stopped just now, before anyone saw it
      if (ask.state.round === 0) await uncountPlan(pool, ask.account, ask.id)
      return
    }
    settle(ask, { status: 'made', id: ask.id, round: ask.state.round + 1, plan: reply.plan })
  }
  /** Work on it after the request was answered, so what goes wrong ends up here. */
  const inBackground = (ask: Ask, work: Promise<void>): void => {
    work.catch(async (error: unknown) => {
      report(error instanceof Error && 'code' in error ? String(error.code) : 'unknown')
      await fail(ask, 'request')
    }).catch(() => {
      // Not even the count could be changed, such as when the database is away
      settle(ask, { status: 'failed', id: ask.id, round: ask.state.round, reason: 'request' })
    })
  }
  const refuse = (full: FullCap): never => {
    throw new Refused(429, full === 'account' ? "This month's plans are used up" : 'No more plans can be made for anyone this month', nextMonth())
  }

  return {
    ask: async (account, request) => {
      const before = asks.get(account)
      if (before?.state.status === 'working') throw new Refused(409, 'A plan is being made already')
      if (before) remove(before)
      const [model] = models
      if (!model) throw new Refused(404, 'Not found')
      const first = requestPrompt(request)
      const id = randomUUID()
      const ask: Ask = { id, account, first, models, prompt: first, reply: null, isFixing: false, state: { status: 'working', id, round: 0 } }
      // Before anything is waited for, so a second request finds it
      asks.set(account, ask)
      try {
        const next = await nextPlanAt(pool, account)
        if (next) throw new Refused(429, 'The next plan has to wait', next)
        const started = await start(ask, model)
        if (typeof started === 'string') return refuse(started)
        inBackground(ask, follow(ask, started.reply))
        return ask.state
      } catch (error) {
        remove(ask)
        throw error
      }
    },
    look: account => asks.get(account)?.state ?? { status: 'none' },
    reject: (account, id, round, errors) => {
      const ask = asks.get(account)
      if (ask?.id !== id) throw new Refused(409, 'This plan is gone')
      // A phone that didn't hear the answer asks again: it's being worked on, or done
      if (ask.state.status === 'made' && ask.state.round === round) {
        clearTimeout(ask.timer)
        ask.state = { status: 'working', id: ask.id, round }
        inBackground(ask, improve(ask, errors))
      }
      return ask.state
    },
    forget: (account, id) => {
      const ask = asks.get(account)
      if (ask && (id === undefined || ask.id === id)) remove(ask)
    },
    stop: () => {
      for (const ask of [...asks.values()]) remove(ask)
      stopping.abort()
    }
  }
}
