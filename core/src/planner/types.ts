import type { DateString } from '../dates/types.ts'
import type { Phase } from '../gym/types.ts'
import type { DayKind } from '../records/types.ts'

/** One week of a plan, decided by code before a model fills it in (buildSchedule). */
export type ScheduleWeek = {
  /** Counts from 1. */
  week: number,
  /** Its Monday. */
  startDate: DateString,
  phase: Phase,
  kind: DayKind
}
