import type { PlanRule } from './types.ts'

/** The plan has as many weeks as the goal. */
export const weeksMatchGoal: PlanRule = ({ weeks }, { goal }) => weeks.length === goal.weeks
  ? []
  : [{ path: 'weeks', message: `has ${String(weeks.length)} weeks; the goal is ${String(goal.weeks)} weeks` }]
