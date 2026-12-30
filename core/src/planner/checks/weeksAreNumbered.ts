import type { PlanRule } from './types.ts'

/** Weeks are numbered 1, 2, 3, ... in order. */
export const weeksAreNumbered: PlanRule = ({ weeks }) => weeks.flatMap(({ week }, index) => week === index + 1
  ? []
  : [{ path: `weeks[${String(index)}].week`, message: `should be ${String(index + 1)}` }])
