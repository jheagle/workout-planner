import { buildPrompt, fixMessage, planInstructions } from './planPrompt.js'
import { LIMITS } from '#core/planner/checks/limits.ts'
import { buildPlanContext } from '#core/planner/buildPlanContext.ts'
import { planRequest } from '#core/planner/planRequest.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday } from '#core/planner/fixture.ts'

describe('planInstructions', () => {
  test('states the rules with the checks\' own numbers', () => {
    const text = planInstructions()
    expect(text).toContain(`at most ${LIMITS.maxWeeklySets} a week`)
    expect(text).toContain('schedule[].maxRisePercent')
    expect(text).not.toMatch(/bulk|\bcut\b|avoid/)
    expect(text).toContain('at most 60% of the sets')
    expect(text).toContain('at most 70% of the sets')
    expect(text).toContain('load.min + a whole number of load.step')
    expect(text).toContain('run: groups calves, glutes, hamstrings, quads')
    expect(text).toContain('profile.firstExercise')
    expect(text).toContain(`for at most ${LIMITS.maxBuildWeeksAtTop} build weeks in a row`)
    expect(text).toContain('the days differ in weight, sets or reps')
  })
})

describe('buildPrompt', () => {
  test('the allowed fields of the context go first, marked for the prompt cache', () => {
    const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })
    const { system, messages } = buildPrompt(context)
    expect(system).toBe(planInstructions())
    expect(messages).toEqual([{
      role: 'user',
      content: [
        { type: 'text', text: `Context:\n${JSON.stringify(planRequest(context))}`, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'Write the plan.' }
      ]
    }])
  })
})

describe('fixMessage', () => {
  test('lists each error with its field', () => {
    expect(fixMessage([{ path: 'weeks[0]', message: 'too much' }]).content).toMatch(/^The checks found these problems:\n- weeks\[0\]: too much\n/)
  })
})
