import { EVAL_CASES, formatGrades, goalFor, gradeRecord, previewCase, runEvalCase, summarize, usageCost } from './planEvals.js'
import { checkPlan, checkPlanByRule, PLAN_RULES } from './planChecks.js'
import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { fakePlanModel, PlanModelError } from './planModel.js'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday } from '#core/planner/fixture.ts'
import { validPlan } from './planFixture.js'

// The fixture's goal as an eval case: 175 x 5 on the bench in 4 weeks
const benchCase = (overrides = {}) => ({ id: 'bench-5x175-4w', exercise: 'Barbell bench press', weight: 175, reps: 5, weeks: 4, expect: 'ok', ...overrides })
const options = model => ({ rows: fixtureRows(), profile: fixtureProfile(), model, today: fixtureToday(), effort: 'high' })

// The valid plan with the bench at 167.5 in week 1: the barbell can't make it
const brokenPlan = () => {
  const plan = validPlan()
  plan.weeks[0].days[0].exercises[0].weight.amount = 167.5
  return plan
}

// A fake model whose replies report token usage, priced as Opus 5.5
const pricedModel = (replies, usage) => {
  const model = fakePlanModel(replies)
  const propose = model.propose
  model.name = 'claude-opus-5-5'
  model.propose = async request => ({ ...(await propose(request)), usage, model: 'claude-opus-5-5' })
  return model
}

describe('checkPlanByRule', () => {
  test('lists every rule, and its errors are checkPlan\'s', () => {
    const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })
    const byRule = checkPlanByRule(brokenPlan(), context)
    expect(Object.keys(byRule)).toEqual(PLAN_RULES.map(rule => rule.name))
    expect(byRule.weightsFitEquipment).toHaveLength(1)
    expect(Object.values(byRule).flat()).toEqual(checkPlan(brokenPlan(), context))
  })
})

describe('the cases', () => {
  test('ids are unique and every case expects ok or goal-rejected', () => {
    expect(new Set(EVAL_CASES.map(evalCase => evalCase.id)).size).toBe(EVAL_CASES.length)
    EVAL_CASES.forEach(evalCase => expect(['ok', 'goal-rejected']).toContain(evalCase.expect))
  })

  test('a case\'s goal finds its exercise by name, in any case, or says which is missing', () => {
    expect(goalFor(benchCase({ exercise: 'BARBELL BENCH PRESS' }), fixtureRows(), fixtureProfile()))
      .toEqual({ exerciseId: 'bench', weight: { amount: 175, unit: 'lbs' }, reps: 5, weeks: 4 })
    expect(() => goalFor(benchCase({ exercise: 'Zercher squat' }), fixtureRows(), fixtureProfile())).toThrow(/no exercise named "Zercher squat"/)
  })

  test('the preview says whether a goal fits what the case expects, with no model call', () => {
    const preview = previewCase(benchCase(), { rows: fixtureRows(), profile: fixtureProfile(), today: fixtureToday() })
    expect(preview).toMatchObject({ case: 'bench-5x175-4w', estimatedMax: 192.5, goalErrors: [], fits: true })
    const tooMuch = previewCase(benchCase({ weight: 225 }), { rows: fixtureRows(), profile: fixtureProfile(), today: fixtureToday() })
    expect(tooMuch.fits).toBe(false)
    expect(tooMuch.goalErrors[0].path).toBe('goal')
  })
})

describe('runEvalCase and gradeRecord', () => {
  test('a plan that passes first time: one round, passed, timed', async () => {
    const record = await runEvalCase(benchCase(), options(fakePlanModel([validPlan()])))
    expect(record).toMatchObject({ case: 'bench-5x175-4w', today: '2026-11-26', model: 'fake', effort: 'high', status: 'ok' })
    expect(record.rounds).toHaveLength(1)
    expect(typeof record.rounds[0].seconds).toBe('number')
    const graded = gradeRecord(record, options())
    expect(graded).toMatchObject({ pass: true, firstRound: true, rounds: 1, rules: {}, cost: null })
  })

  test('fixed in the fix round: passes, but not first time, and the broken rule is counted', async () => {
    const record = await runEvalCase(benchCase(), options(fakePlanModel([brokenPlan(), validPlan()])))
    expect(gradeRecord(record, options())).toMatchObject({ status: 'ok', pass: true, firstRound: false, rounds: 2, rules: { weightsFitEquipment: 1 } })
  })

  test('an unrealistic goal costs nothing: no model call, and it passes when the case expects the rejection', async () => {
    const model = fakePlanModel([])
    const record = await runEvalCase(benchCase({ weight: 225, expect: 'goal-rejected' }), options(model))
    expect(model.requests).toHaveLength(0)
    expect(gradeRecord(record, options())).toMatchObject({ status: 'goal-rejected', pass: true, firstRound: null, rounds: 0, cost: 0 })
  })

  test('a reply that isn\'t JSON is counted as its own rule', async () => {
    const record = await runEvalCase(benchCase(), options(fakePlanModel(['no plan here', 'still none'])))
    expect(gradeRecord(record, options())).toMatchObject({ status: 'failed', pass: false, rules: { replyIsJson: 2 } })
  })

  test('tokens and dollars add up over the rounds', async () => {
    const usage = { input_tokens: 100, cache_creation_input_tokens: 40000, cache_read_input_tokens: 0, output_tokens: 30000 }
    const record = await runEvalCase(benchCase(), options(pricedModel([brokenPlan(), validPlan()], usage)))
    const graded = gradeRecord(record, options())
    expect(graded.tokensIn).toBe(80200)
    expect(graded.tokensOut).toBe(60000)
    // Each round: 100 x $4 + 40,000 x $5 + 30,000 x $20 per million = $0.8004
    expect(graded.cost).toBeCloseTo(1.6008, 4)
  })

  test('a run through batches is recorded as one and priced at half', async () => {
    const usage = { input_tokens: 100, cache_creation_input_tokens: 40000, cache_read_input_tokens: 0, output_tokens: 30000 }
    const model = pricedModel([validPlan()], usage)
    model.batch = true
    const record = await runEvalCase(benchCase(), options(model))
    expect(record.batch).toBe(true)
    expect(gradeRecord(record, options()).cost).toBeCloseTo(0.4002, 4)
  })

  test('re-grading a saved run uses the rules as they are now, not what the run said', async () => {
    const record = await runEvalCase(benchCase(), options(fakePlanModel([validPlan()])))
    // As if the plan had been saved before a rule that it breaks: put the broken plan in the saved round
    const saved = JSON.parse(JSON.stringify({ ...record, rounds: [{ ...record.rounds[0], plan: brokenPlan() }] }))
    expect(gradeRecord(saved, options())).toMatchObject({ status: 'failed', pass: false, firstRound: false, rules: { weightsFitEquipment: 1 } })
  })
})

describe('a run with a fallback model', () => {
  const cutOff = usage => ({
    name: 'claude-haiku-5-5',
    propose: async () => { throw new PlanModelError('max_tokens', 'too long', { usage, model: 'claude-haiku-5-5' }) }
  })

  test('the first model\'s cut-off reply is counted and priced, and the case shows the fallback', async () => {
    const usage = { input_tokens: 0, cache_creation_input_tokens: 40000, output_tokens: 64000 }
    const record = await runEvalCase(benchCase(), { ...options(cutOff(usage)), fallback: pricedModel([validPlan()], usage) })
    expect(record).toMatchObject({ status: 'ok', model: 'claude-haiku-5-5', fallback: 'claude-opus-5-5', fellBack: { status: 'model-error', reason: 'max_tokens' } })
    expect(record.rounds.map(round => typeof round.seconds)).toEqual(['number', 'number'])
    const graded = gradeRecord(record, options())
    expect(graded).toMatchObject({ status: 'ok', fellBack: true, pass: true, firstRound: false, rounds: 2, rules: { max_tokens: 1 } })
    // Haiku: 40,000 x $0.125 + 64,000 x $0.50 = $0.037; Opus: 40,000 x $5 + 64,000 x $20 = $1.48
    expect(graded.cost).toBeCloseTo(1.517, 3)
    expect(formatGrades([graded])).toMatch(/ok \(fallback\)[\s\S]*fell back 1;/)
  })
})

describe('usageCost', () => {
  test('prices each kind of token, and knows no price for an unknown model', () => {
    expect(usageCost({ input_tokens: 1e6, output_tokens: 1e6, cache_creation_input_tokens: 1e6, cache_read_input_tokens: 1e6 }, 'claude-opus-5-5')).toBeCloseTo(29.2)
    expect(usageCost({ output_tokens: 1e6 }, 'claude-sonnet-5-5')).toBe(10)
    expect(usageCost({ output_tokens: 1 }, 'fake')).toBeNull()
  })

  test('a batch costs half', () => {
    expect(usageCost({ output_tokens: 1e6 }, 'claude-opus-5-5', true)).toBe(10)
  })
})

describe('summarize and formatGrades', () => {
  const grades = [
    { case: 'a', expect: 'ok', status: 'ok', pass: true, firstRound: true, rounds: 1, rules: {}, tokensIn: 45000, tokensOut: 40000, cost: 1.0, seconds: 200 },
    { case: 'b', expect: 'ok', status: 'failed', pass: false, firstRound: false, rounds: 2, rules: { weightsRiseGradually: 2, repsWithinMax: 1 }, tokensIn: 90000, tokensOut: 70000, cost: 1.5, seconds: 400 },
    { case: 'c', expect: 'goal-rejected', status: 'goal-rejected', pass: true, firstRound: null, rounds: 0, rules: {}, tokensIn: 0, tokensOut: 0, cost: 0, seconds: 0 }
  ]

  test('totals: passes, first-round passes among cases that reached the model, cost, rules by count', () => {
    expect(summarize(grades)).toEqual({
      cases: 3, passed: 2, modelCases: 2, firstRound: 1, fellBack: 0, cost: 2.5, seconds: 600, rules: [['weightsRiseGradually', 2], ['repsWithinMax', 1]]
    })
  })

  test('the cost is unknown when any case\'s is', () => {
    expect(summarize([...grades, { ...grades[0], cost: null }]).cost).toBeNull()
  })

  test('the table has a row per case and the totals', () => {
    const text = formatGrades(grades)
    expect(text.split('\n')[0]).toMatch(/^case\s+expect\s+status\s+pass/)
    expect(text).toMatch(/^b\s+ok\s+failed\s+NO\s+no\s+2\s+90,000\s+70,000\s+\$1\.50\s+400\s+weightsRiseGradually 2, repsWithinMax 1$/m)
    expect(text).toMatch(/Passed 2 of 3; first-round passes 1 of 2 model cases; cost \$2\.50; 10 minutes/)
    expect(text).toMatch(/Rules broken: weightsRiseGradually 2, repsWithinMax 1/)
  })
})
