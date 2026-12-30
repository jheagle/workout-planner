import type { PlanRule } from './types.ts'

/** No week has more training days than the profile allows. */
export const daysFitTheWeek: PlanRule = ({ weeks }, { profile }) => weeks.flatMap(({ days }, index) => days.length <= profile.daysPerWeek
  ? []
  : [{ path: `weeks[${String(index)}].days`, message: `has ${String(days.length)} training days; at most ${String(profile.daysPerWeek)}` }])
