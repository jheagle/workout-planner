import { expect, test } from 'vitest'
import { buildPlanContext } from '../buildPlanContext.ts'
import { LIMITS } from '../checks/limits.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday } from '../fixture.ts'
import { planRequest } from '../planRequest.ts'
import { buildPrompt } from './buildPrompt.ts'
import { fixMessage } from './fixMessage.ts'
import { planInstructions } from './planInstructions.ts'

test("the instructions state the rules with the checks' own numbers", () => {
  const text = planInstructions()
  for (const rule of [
    `at most ${String(LIMITS.maxWeeklySets)} a week`,
    'schedule[].maxRisePercent',
    'at most 60% of the sets',
    'at most 70% of the sets',
    'load.min + a whole number of load.step',
    'run: groups calves, glutes, hamstrings, quads',
    'profile.firstExercise',
    'seven days from firstWeekday',
    `for at most ${String(LIMITS.maxBuildWeeksAtTop)} build weeks in a row`,
    'the days differ in weight, sets or reps'
  ]) expect(text).toContain(rule)
  expect(text).not.toMatch(/bulk|\bcut\b|avoid/)
})

test('the allowed fields of the context go first, marked for the prompt cache', () => {
  const context = buildPlanContext({ goal: fixtureGoal(), profile: fixtureProfile(), rows: fixtureRows(), today: fixtureToday() })
  expect(buildPrompt(context)).toEqual({
    system: planInstructions(),
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: `Context:\n${JSON.stringify(planRequest(context))}`, cache_control: { type: 'ephemeral' } },
        { type: 'text', text: 'Write the plan.' }
      ]
    }]
  })
})

test('the second try lists each error with its field', () => {
  expect(fixMessage([{ path: 'weeks[0]', message: 'too much' }]).content).toMatch(/^The checks found these problems:\n- weeks\[0\]: too much\n/)
})
