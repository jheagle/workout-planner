import { generatePlan } from './generatePlan.js'
import { fakePlanModel } from './planModel.js'
import { PlanModelError } from '#core/planner/model/PlanModelError.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, privatePerson, validPlan } from '#core/planner/fixture.ts'

const run = (model, overrides = {}) => generatePlan({
  goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday(), model, ...overrides
})

// The valid plan with the bench at 167.5 in week 1: one error, a weight the barbell can't make
const brokenPlan = () => {
  const plan = validPlan()
  plan.weeks[0].days[0].exercises[0].weight.amount = 167.5
  return plan
}

describe('generatePlan', () => {
  test('a plan that passes on the first try is returned after one call', async () => {
    const model = fakePlanModel([validPlan()])
    const result = await run(model)
    expect(result.status).toBe('ok')
    expect(result.plan).toEqual(validPlan())
    expect(result.rounds).toHaveLength(1)
    expect(model.requests).toHaveLength(1)
  })

  test('the request has the instructions, the context and the plan\'s schema', async () => {
    const model = fakePlanModel([validPlan()])
    await run(model)
    const [request] = model.requests
    expect(request.system).toMatch(/strength training plans/)
    expect(request.schema.required).toEqual(['summary', 'weeks'])
    expect(request.messages[0].content[0].text).toMatch(/^Context:\n\{"goal":\{"exerciseId":"bench"/)
  })

  test('errors go back once with the reply unchanged; a fixed plan is ok', async () => {
    const model = fakePlanModel([brokenPlan(), validPlan()])
    const result = await run(model)
    expect(result.status).toBe('ok')
    expect(result.rounds.map(round => round.errors.length)).toEqual([1, 0])
    const second = model.requests[1].messages
    expect(second).toHaveLength(3)
    expect(second[1]).toEqual({ role: 'assistant', content: [{ type: 'text', text: JSON.stringify(brokenPlan()) }] })
    expect(second[2].content).toMatch(/- weeks\[0\]\.days\[0\]\.exercises\[0\]\.weight: the barbell can't make 167\.5 lbs/)
  })

  test('still broken after the fix round: failed, with the last plan and its errors', async () => {
    const model = fakePlanModel([brokenPlan(), brokenPlan()])
    const result = await run(model)
    expect(result.status).toBe('failed')
    expect(result.plan).toEqual(brokenPlan())
    expect(result.errors).toHaveLength(1)
    expect(model.requests).toHaveLength(2)
  })

  test('a reply that isn\'t JSON counts as an error and gets the fix round', async () => {
    const model = fakePlanModel(['Here is your plan!', validPlan()])
    const result = await run(model)
    expect(result.status).toBe('ok')
    expect(result.rounds[0]).toMatchObject({ plan: null, errors: [{ path: '', message: 'the reply was not a JSON plan' }] })
  })

  test('fixRounds: 0 asks once', async () => {
    const model = fakePlanModel([brokenPlan()])
    expect((await run(model, { fixRounds: 0 })).status).toBe('failed')
    expect(model.requests).toHaveLength(1)
  })

  test('a model error in the fix round keeps the first round, and is a round of its own', async () => {
    const model = fakePlanModel([brokenPlan()])
    const result = await run(model)
    expect(result.status).toBe('model-error')
    expect(result.reason).toBe('request')
    expect(result.errors).toEqual([{ path: '', message: 'no more fake replies' }])
    expect(result.rounds).toHaveLength(2)
    expect(result.rounds[0].errors).toHaveLength(1)
    expect(result.rounds[1]).toEqual({ plan: null, errors: result.errors, usage: null, model: 'fake', failed: 'request' })
    expect(result.plan).toEqual(brokenPlan())
  })

  test('a decline in the first round: model-error with its reason and no plan', async () => {
    const declined = new PlanModelError('refusal', 'the model declined')
    const model = { name: 'declines', propose: async () => { throw declined } }
    const result = await run(model)
    expect(result).toMatchObject({ status: 'model-error', reason: 'refusal', plan: null, rounds: [{ plan: null, failed: 'refusal', model: 'declines' }] })
    expect(result.errors[0].message).toBe('the model declined')
  })

  test('a reply cut off at the limit keeps what it cost', async () => {
    const usage = { input_tokens: 10, output_tokens: 64000 }
    const model = { name: 'small', propose: async () => { throw new PlanModelError('max_tokens', 'too long', { usage, model: 'small-1' }) } }
    const result = await run(model)
    expect(result.rounds).toEqual([{ plan: null, errors: result.errors, usage, model: 'small-1', failed: 'max_tokens' }])
  })

  describe('with a fallback model', () => {
    const cutOff = () => ({ name: 'small', propose: async () => { throw new PlanModelError('max_tokens', 'too long') } })

    test('not asked when the first model\'s plan passes', async () => {
      const fallback = fakePlanModel([validPlan()])
      const result = await run(fakePlanModel([validPlan()]), { fallback })
      expect(result.status).toBe('ok')
      expect(fallback.requests).toHaveLength(0)
      expect(result.fellBack).toBeUndefined()
    })

    test('asked fresh when the first model runs out of room; every round is kept, the fallback\'s marked', async () => {
      const fallback = fakePlanModel([validPlan()])
      const result = await run(cutOff(), { fallback })
      expect(result).toMatchObject({ status: 'ok', plan: validPlan(), errors: [], fellBack: { status: 'model-error', reason: 'max_tokens' } })
      expect(result.reason).toBeUndefined()
      expect(result.rounds.map(round => [round.model, round.failed, round.fallback])).toEqual([['small', 'max_tokens', undefined], ['fake', undefined, true]])
      // A fresh start: the instructions and the context, not the first model's replies
      expect(fallback.requests[0].messages).toHaveLength(1)
    })

    test('asked when the first model still breaks rules after the fix round', async () => {
      const fallback = fakePlanModel([validPlan()])
      const result = await run(fakePlanModel([brokenPlan(), brokenPlan()]), { fallback })
      expect(result).toMatchObject({ status: 'ok', fellBack: { status: 'failed' } })
      expect(result.rounds).toHaveLength(3)
    })

    test('when the fallback fails too, its outcome is the result', async () => {
      const result = await run(cutOff(), { fallback: fakePlanModel([brokenPlan(), brokenPlan()]) })
      expect(result).toMatchObject({ status: 'failed', plan: brokenPlan(), fellBack: { status: 'model-error', reason: 'max_tokens' } })
    })
  })

  test('an unrealistic goal never reaches the model', async () => {
    const model = fakePlanModel([])
    const result = await run(model, { goal: { ...fixtureGoal(), weight: { amount: 225, unit: 'lbs' } } })
    expect(result.status).toBe('goal-rejected')
    expect(result.errors[0].path).toBe('goal')
    expect(model.requests).toHaveLength(0)
  })

  test('a chosen start date moves the schedule; a past one is rejected', async () => {
    const later = await run(fakePlanModel([validPlan()]), { goal: { ...fixtureGoal(), startDate: '2026-12-09' } })
    expect(later.context.schedule[0].startDate).toBe('2026-12-14')
    const past = await run(fakePlanModel([]), { goal: { ...fixtureGoal(), startDate: '2026-11-01' } })
    expect(past.errors).toEqual([{ path: 'goal.startDate', message: '2026-11-01 is in the past; today is 2026-11-26' }])
    const bad = await run(fakePlanModel([]), { goal: { ...fixtureGoal(), startDate: '2026-02-30' } })
    expect(bad.errors[0].path).toBe('goal.startDate')
  })
})

test('neither the first request nor the fix round says anything private; the person still sees real names', async () => {
  // The person's own exercise on its named machine, at a weight it can't make and far too heavy
  const plan = validPlan()
  plan.weeks[0].days[0].exercises.push({ exerciseId: 'mine', equipmentId: 'machine', sets: 1, reps: 5, weight: null })
  plan.weeks[1].days[0].exercises.push({ exerciseId: 'mine', equipmentId: 'machine', sets: 1, reps: 5, weight: { amount: 55, unit: 'lbs' } })
  plan.weeks[2].days[0].exercises[0].weight.amount = 300
  const model = fakePlanModel([plan, plan])
  // A goal near today's max: 175 x 5 in 4 weeks is refused in a cut, before any request
  const input = privatePerson()
  const result = await generatePlan({ ...input, goal: { ...input.goal, weight: { amount: 165, unit: 'lbs' } }, model })
  expect(model.requests).toHaveLength(2)
  for (const { system, messages } of model.requests) {
    const text = JSON.stringify({ system, messages })
    expect(text).not.toContain('PRIVATE')
    expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}/)
    expect(text).not.toMatch(/\bcut\b|bulk/)
  }
  const fix = model.requests[1].messages[2].content
  expect(fix).toContain('custom exercise 1 needs a weight on the machine')
  expect(fix).toContain('the machine can\'t make 55 lbs')
  expect(result.errors.map(({ message }) => message).join('\n')).toContain('PRIVATE knee rehab press needs a weight on the PRIVATE clinic machine')
})
