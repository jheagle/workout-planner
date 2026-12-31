/**
 * The eval set for the plan generator: a few goals, run through the real generator, graded by the same checks the
 * generator uses. One run answers: how often does a plan pass, on the first round or after the fix round, which
 * rules break most, and what it costs in tokens, dollars and minutes. Runs are saved, so a later change to the
 * rules can re-grade old plans without paying for new ones, and two models or effort levels can be compared on the
 * same cases. LJS-2, 2026-12-06.
 *
 * In CI the evals run on fake models (planEvals.test.js); real runs are on demand with `npm run evals`, because
 * each case is a real model call (about $1 and a few minutes at high effort).
 * @module planEvals
 */

import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { checkGoal } from '#core/planner/checks/checkGoal.ts'
import { reachableMax } from '#core/planner/reachableMax.ts'
import { checkPlanByRule } from '#core/planner/checks/checkPlanByRule.ts'
import { fromMonday } from './fromMonday.js'
import { generatePlan } from './generatePlan.js'

/**
 * Dollars per million tokens, by model: input, output, cache writes (5-minute cache, 1.25x input) and cache reads.
 * From Anthropic's price list, 2026-12. Opus 4.8 is here because the refusal fallback can answer with it.
 */
export const PRICES = {
  'claude-opus-5-5': { input: 4, output: 20, cacheWrite: 5, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheWrite: 2.5, cacheRead: 0.1 },
  'claude-haiku-5-5': { input: 0.1, output: 0.5, cacheWrite: 0.125, cacheRead: 0.01 },
  'claude-opus-4-8': { input: 5, output: 25, cacheWrite: 6.25, cacheRead: 0.5 }
}

/**
 * The cases. Each names its exercise (the database's name) and what the generator should do with it: 'ok' (a plan
 * that passes every check) or 'goal-rejected' (an unrealistic goal, refused before any model call, so it costs
 * nothing). Goals are Joshua's lifts, from his history as of 2026-12-06; a case whose goal no longer fits his
 * numbers shows up in `npm run evals -- --dry-run`.
 * @type {EvalCase[]}
 */
export const EVAL_CASES = [
  // The plan he wants now: the first real run's goal (2026-11-27)
  { id: 'bench-1x205-12w', exercise: 'Barbell bench press', weight: 205, reps: 1, weeks: 12, expect: 'ok' },
  // A short plan: the schedule is only build weeks, a taper and the test
  { id: 'bench-5x165-6w', exercise: 'Barbell bench press', weight: 165, reps: 5, weeks: 6, expect: 'ok' },
  // A leg goal (back to his best estimate): runs on Wed and Sat mean legs can't be hard the day before or on the day
  { id: 'hack-squat-5x480-8w', exercise: 'Hack Squat', weight: 480, reps: 5, weeks: 8, expect: 'ok' },
  // A goal on a dip belt: bodyweight plus the belt (WP-9)
  { id: 'dips-belt-90x5-10w', exercise: 'Triceps Dips', weight: 90, reps: 5, weeks: 10, expect: 'ok' },
  // Far too much, too soon: no model call
  { id: 'bench-1x315-4w', exercise: 'Barbell bench press', weight: 315, reps: 1, weeks: 4, expect: 'goal-rejected' }
]

/**
 * @typedef {Object} EvalCase
 * @property {string} id - short and unique; it names the saved file
 * @property {string} exercise - the exercise's name (any case) or id
 * @property {number} weight - in the profile's unit unless `unit` says otherwise
 * @property {string} [unit]
 * @property {number} reps
 * @property {number} weeks
 * @property {string} expect - 'ok' or 'goal-rejected'
 */

/**
 * @typedef {Object} EvalRecord
 * @property {string} case - the case's id
 * @property {string} expect
 * @property {Goal} goal
 * @property {string} today - 'YYYY-MM-DD', the day it ran (re-grading builds the context as of then)
 * @property {string} model - the model asked
 * @property {(string|null)} effort
 * @property {boolean} [batch] - asked through the Message Batches API (half price)
 * @property {string} status - generatePlan's status
 * @property {string} [reason]
 * @property {string} [fallback] - the fallback model, when there was one
 * @property {{status: string, reason: (string|undefined)}} [fellBack] - the first model's outcome, when the fallback was asked
 * @property {PlanError[]} errors - what generatePlan said was left
 * @property {Array<Object>} rounds - generatePlan's rounds (PlanRound), each with its seconds
 * @property {number} seconds
 */

/**
 * A local date as 'YYYY-MM-DD'.
 * @param {Date} date
 * @returns {string}
 */
const localDate = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(part => String(part).padStart(2, '0')).join('-')

/**
 * The goal a case asks for, with its exercise found by name or id.
 * @param {EvalCase} evalCase
 * @param {PlanRows} rows
 * @param {GymProfile} profile
 * @returns {Goal}
 */
export const goalFor = (evalCase, rows, profile) => {
  const wanted = String(evalCase.exercise).toLowerCase()
  const exercise = rows.exercises.find(row => String(row._id) === wanted || String(row.name).toLowerCase() === wanted)
  if (!exercise) throw new Error(`eval case ${evalCase.id}: no exercise named "${evalCase.exercise}"`)
  return {
    exerciseId: String(exercise._id),
    weight: { amount: evalCase.weight, unit: evalCase.unit || profile.unit },
    reps: evalCase.reps,
    weeks: evalCase.weeks
  }
}

/**
 * What a case's goal looks like before any model call (free): the estimated max now, the max the goal needs, the
 * most the weeks can reach, and the goal check's errors. For `--dry-run`, to see that the cases still fit.
 * @param {EvalCase} evalCase
 * @param {Object} options
 * @param {PlanRows} options.rows
 * @param {GymProfile} options.profile
 * @param {Date} [options.today]
 * @returns {{case: string, expect: string, estimatedMax: (number|null), targetMax: number, reachable: (number|null), goalErrors: PlanError[], fits: boolean}}
 */
export const previewCase = (evalCase, { rows, profile, today = new Date() }) => {
  const goal = goalFor(evalCase, rows, profile)
  const context = buildPlanContext({ goal: fromMonday(goal, today), profile, rows, today })
  const goalErrors = checkGoal(goal, context)
  const estimatedMax = context.goal.estimatedMax ? context.goal.estimatedMax.amount : null
  return {
    case: evalCase.id,
    expect: evalCase.expect,
    estimatedMax,
    targetMax: context.goal.targetMax.amount,
    reachable: estimatedMax === null ? null : Math.round(reachableMax(estimatedMax, context.schedule) * 10) / 10,
    goalErrors,
    fits: (goalErrors.length === 0) === (evalCase.expect === 'ok')
  }
}

/**
 * Wraps a plan model to time each call.
 * @param {{name: string, propose: Function}} model
 * @param {number[]} [seconds] - where the times go: one list for the model and its fallback, in call order
 * @returns {{name: string, propose: Function, seconds: number[]}}
 */
const timed = (model, seconds = []) => ({
  name: model.name,
  seconds,
  propose: async request => {
    const started = Date.now()
    try {
      return await model.propose(request)
    } finally {
      seconds.push(Math.round((Date.now() - started) / 100) / 10)
    }
  }
})

/**
 * Runs one case through the real generator.
 * @param {EvalCase} evalCase
 * @param {Object} options
 * @param {PlanRows} options.rows
 * @param {GymProfile} options.profile
 * @param {{name: string, propose: Function}} options.model
 * @param {{name: string, propose: Function}} [options.fallback] - asked when the model gives no passing plan
 * @param {string} [options.effort] - recorded with the run, for comparing runs
 * @param {Date} [options.today]
 * @returns {Promise<EvalRecord>}
 */
export const runEvalCase = async (evalCase, { rows, profile, model, fallback = null, effort = null, today = new Date() }) => {
  const goal = goalFor(evalCase, rows, profile)
  const clock = timed(model)
  const started = Date.now()
  const result = await generatePlan({ goal, profile, rows, model: clock, fallback: fallback && timed(fallback, clock.seconds), today })
  return {
    case: evalCase.id,
    expect: evalCase.expect,
    goal,
    today: localDate(today),
    model: model.name,
    effort,
    batch: Boolean(model.batch),
    status: result.status,
    ...(result.reason ? { reason: result.reason } : {}),
    ...(fallback ? { fallback: fallback.name } : {}),
    ...(result.fellBack ? { fellBack: result.fellBack } : {}),
    errors: result.errors,
    rounds: result.rounds.map((round, index) => ({ ...round, seconds: clock.seconds[index] ?? null })),
    seconds: Math.round((Date.now() - started) / 100) / 10
  }
}

/**
 * What one model reply cost in dollars, or null for a model with no price here.
 * @param {Object} usage - the API's usage: input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens
 * @param {string} model
 * @param {boolean} [batch] - through the Message Batches API: every token at half price
 * @returns {(number|null)}
 */
export const usageCost = (usage = {}, model, batch = false) => {
  const price = PRICES[model]
  if (!price) return null
  const tokens = name => usage[name] || 0
  return (tokens('input_tokens') * price.input +
    tokens('output_tokens') * price.output +
    tokens('cache_creation_input_tokens') * price.cacheWrite +
    tokens('cache_read_input_tokens') * price.cacheRead) / 1e6 * (batch ? 0.5 : 1)
}

/**
 * @typedef {Object} EvalGrade
 * @property {string} case
 * @property {string} expect
 * @property {string} status
 * @property {boolean} fellBack - the fallback model was asked
 * @property {boolean} pass - the status is the one the case expects
 * @property {(boolean|null)} firstRound - the first plan passed every check (null with no model call)
 * @property {number} rounds - model calls made
 * @property {Object<string, number>} rules - errors per rule over every round (only the rules that broke)
 * @property {number} tokensIn - all input: uncached, cache writes and cache reads
 * @property {number} tokensOut - thinking and the plan
 * @property {(number|null)} cost - dollars; null when a model has no price here
 * @property {number} seconds
 */

/**
 * Grades a run: the rounds' errors are counted by the rule that found them.
 * @param {EvalRecord} record
 * @param {Function} [rulesFor] - a round's errors by rule; by default re-checks the round's plan, given a context
 * @returns {EvalGrade}
 */
const grade = (record, rulesFor) => {
  const rules = {}
  let tokensIn = 0
  let tokensOut = 0
  let cost = 0
  record.rounds.forEach(round => {
    Object.entries(rulesFor(round)).forEach(([rule, errors]) => {
      if (errors.length) rules[rule] = (rules[rule] || 0) + errors.length
    })
    const usage = round.usage || {}
    tokensIn += (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) + (usage.cache_read_input_tokens || 0)
    tokensOut += usage.output_tokens || 0
    const roundCost = usageCost(usage, round.model, Boolean(record.batch))
    cost = cost === null || roundCost === null ? null : cost + roundCost
  })
  return {
    case: record.case,
    expect: record.expect,
    status: record.status,
    fellBack: Boolean(record.fellBack),
    pass: record.status === record.expect,
    firstRound: record.rounds.length ? Object.values(rulesFor(record.rounds[0])).every(errors => !errors.length) : null,
    rounds: record.rounds.length,
    rules,
    tokensIn,
    tokensOut,
    cost: cost === null ? null : Math.round(cost * 10000) / 10000,
    seconds: record.seconds
  }
}

/**
 * Grades a run against the rules as they are now: each round's plan is checked again (no model call). Right after a
 * run this matches what the generator saw; after a rule changes, it shows how the old plans fare under the new rule.
 * The status is re-judged too: 'ok' when the last plan now passes, 'failed' when it doesn't.
 * @param {EvalRecord} record
 * @param {Object} options
 * @param {PlanRows} options.rows
 * @param {GymProfile} options.profile
 * @returns {EvalGrade}
 */
export const gradeRecord = (record, { rows, profile }) => {
  const [year, month, day] = record.today.split('-').map(Number)
  const today = new Date(year, month - 1, day)
  const context = buildPlanContext({ goal: fromMonday(record.goal, today), profile, rows, today })
  const byRule = round => {
    // A failed call counts under its reason (max_tokens, refusal, request)
    if (round.failed) return { [round.failed]: round.errors }
    return round.plan ? checkPlanByRule(round.plan, context) : { replyIsJson: [{ path: '', message: 'the reply was not a JSON plan' }] }
  }
  const graded = grade(record, byRule)
  const last = record.rounds[record.rounds.length - 1]
  if (last && !last.failed && ['ok', 'failed'].includes(record.status)) {
    graded.status = Object.values(byRule(last)).every(errors => !errors.length) ? 'ok' : 'failed'
    graded.pass = graded.status === record.expect
  }
  return graded
}

/**
 * The totals over a run's grades.
 * @param {EvalGrade[]} grades
 * @returns {{cases: number, passed: number, modelCases: number, firstRound: number, fellBack: number, cost: (number|null), seconds: number, rules: Array<Array<(string|number)>>}} - rules: [rule, errors] pairs, most first
 */
export const summarize = grades => {
  const rules = {}
  grades.forEach(graded => Object.entries(graded.rules).forEach(([rule, count]) => { rules[rule] = (rules[rule] || 0) + count }))
  const modelCases = grades.filter(graded => graded.firstRound !== null)
  const cost = grades.reduce((total, graded) => total === null || graded.cost === null ? null : total + graded.cost, 0)
  return {
    cases: grades.length,
    passed: grades.filter(graded => graded.pass).length,
    modelCases: modelCases.length,
    firstRound: modelCases.filter(graded => graded.firstRound).length,
    fellBack: grades.filter(graded => graded.fellBack).length,
    cost: cost === null ? null : Math.round(cost * 100) / 100,
    seconds: Math.round(grades.reduce((total, graded) => total + graded.seconds, 0)),
    rules: Object.entries(rules).sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]))
  }
}

/**
 * The grades as a table, then the totals: what `npm run evals` prints and saves.
 * @param {EvalGrade[]} grades
 * @returns {string}
 */
export const formatGrades = grades => {
  const money = cost => cost === null ? '?' : `$${cost.toFixed(2)}`
  const rows = [['case', 'expect', 'status', 'pass', '1st round', 'rounds', 'tokens in', 'tokens out', 'cost', 'seconds', 'rules broken']]
  grades.forEach(graded => rows.push([
    graded.case,
    graded.expect,
    graded.fellBack ? `${graded.status} (fallback)` : graded.status,
    graded.pass ? 'yes' : 'NO',
    graded.firstRound === null ? '-' : graded.firstRound ? 'yes' : 'no',
    String(graded.rounds),
    graded.tokensIn.toLocaleString('en-US'),
    graded.tokensOut.toLocaleString('en-US'),
    money(graded.cost),
    String(graded.seconds),
    Object.entries(graded.rules).map(([rule, count]) => `${rule} ${count}`).join(', ') || '-'
  ]))
  const widths = rows[0].map((_, column) => Math.max(...rows.map(row => row[column].length)))
  const table = rows.map(row => row.map((cell, column) => column === row.length - 1 ? cell : cell.padEnd(widths[column])).join('  ').trimEnd())
  const total = summarize(grades)
  return [
    ...table,
    '',
    `Passed ${total.passed} of ${total.cases}; first-round passes ${total.firstRound} of ${total.modelCases} model cases; ` +
      (total.fellBack ? `fell back ${total.fellBack}; ` : '') +
      `cost ${money(total.cost)}; ${Math.round(total.seconds / 6) / 10} minutes`,
    `Rules broken: ${total.rules.map(([rule, count]) => `${rule} ${count}`).join(', ') || 'none'}`
  ].join('\n')
}
