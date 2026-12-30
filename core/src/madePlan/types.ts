import type { DateString } from '../dates/types.ts'
import type { ProposedPlan } from '../planner/checks/types.ts'
import type { Goal, ScheduleWeek } from '../planner/types.ts'
import type { UUID } from '../records/types.ts'

/** A plan that was made and passed the checks, kept until the person uses it or has another one made. */
export type MadePlan = {
  plan: ProposedPlan,
  /** What it works up to. It can be a milestone below the goal in their answers. */
  goal: Omit<Goal, 'startDate'>,
  /** Its weeks, to give the days their dates and to say which are lighter. */
  schedule: Array<Pick<ScheduleWeek, 'week' | 'startDate' | 'kind'>>,
  /** The day it was made. */
  made: DateString,
  /** What it was made from (planFingerprint). While that's the same, there's no need to ask for another one. */
  madeFrom: string,
  /** Made up, to try the screens with. Nobody should train with it. */
  isExample?: true
}

/** There is one at a time, the same on each of a person's devices, so the latest wins. */
export const MADE_PLAN_ID: UUID = '2f0b9f0e-6c57-4b8e-8f0d-3a4c1d7e5b92'

export const DAY_KINDS: ReadonlyArray<ScheduleWeek['kind']> = ['build', 'lighter', 'taper', 'test']
