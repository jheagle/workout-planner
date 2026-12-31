import { weekdayOf } from '../../dates/weekdayOf.ts'
import type { PlanContext } from '../types.ts'

/** The weekday that every week of the plan starts on. A plan without weeks has none, and Monday does as well as any. */
export const firstWeekday = ({ schedule: [first] }: Pick<PlanContext, 'schedule'>): number => first ? weekdayOf(first.startDate) : 1
