import type { GymProfile } from '../../gym/types.ts'
import { buildPlanContext } from '../buildPlanContext.ts'
import { fixtureGoal, fixtureProfile, fixtureRows, fixtureToday, validPlan } from '../fixture.ts'
import type { Goal, PlanRows } from '../types.ts'
import { layout } from './layout.ts'
import type { PlanError, PlanRule, ProposedDay, ProposedExercise, ProposedPlan } from './types.ts'

type Options = { plan?: ProposedPlan, goal?: Goal, profile?: Partial<GymProfile>, rows?: PlanRows }

/** For the rules' tests: what one rule finds in a plan, by default the valid one. */
export const checkWith = (rule: PlanRule, { plan = validPlan(), goal = fixtureGoal(), profile = {}, rows = fixtureRows() }: Options = {}): PlanError[] => {
  const context = buildPlanContext({ goal, profile: { ...fixtureProfile(), ...profile }, rows, today: fixtureToday() })
  return rule(layout(plan, context), context)
}

/** For the rules' tests: a day of a plan, to change. The numbers count from 0, like the paths in the errors. */
export const dayOf = (plan: ProposedPlan, week: number, day: number): ProposedDay => {
  const found = plan.weeks[week]?.days[day]
  if (!found) throw new Error(`no weeks[${String(week)}].days[${String(day)}]`)
  return found
}

/** For the rules' tests: an exercise of a plan, to change. */
export const itemOf = (plan: ProposedPlan, week: number, day: number, exercise: number): ProposedExercise => {
  const found = dayOf(plan, week, day).exercises[exercise]
  if (!found) throw new Error(`no exercises[${String(exercise)}] there`)
  return found
}
