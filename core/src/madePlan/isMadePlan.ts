import { parseDate } from '../dates/parseDate.ts'
import type { DateString } from '../dates/types.ts'
import { isPlanAnswers } from '../planAnswers/isPlanAnswers.ts'
import { isPlan } from '../planner/checks/isPlan.ts'
import { isWholeIn } from '../planner/checks/isWholeIn.ts'
import { isRecord } from '../utilities/isRecord.ts'
import { DAY_KINDS } from './types.ts'
import type { MadePlan } from './types.ts'

const isDate = (value: unknown): boolean => typeof value === 'string' && parseDate(value as DateString) !== null

const isWeek = (value: unknown, index: number): boolean =>
  isRecord(value) && value.week === index + 1 && isDate(value.startDate) && DAY_KINDS.some(kind => kind === value.kind)

/**
 * Whether what was stored, or is in a backup, can be shown as a made plan: every week has its dates, and every day is a
 * weekday. Whether it's a good plan was checked when it was made.
 */
export const isMadePlan = (value: unknown): value is MadePlan => {
  if (!isRecord(value)) return false
  const { plan, goal, schedule, made, madeFrom, isExample } = value
  return isPlan(plan) && plan.weeks.length > 0 &&
    plan.weeks.every(({ week, days }, index) => week === index + 1 && days.every(({ dayOfWeek }) => isWholeIn(dayOfWeek, 1, 7))) &&
    goal !== undefined && isPlanAnswers({ goal }) &&
    Array.isArray(schedule) && schedule.length === plan.weeks.length && schedule.every(isWeek) &&
    isDate(made) && typeof madeFrom === 'string' &&
    (isExample === undefined || isExample === true)
}
