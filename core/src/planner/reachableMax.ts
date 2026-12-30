import { PHASE_PACE } from './phasePace.ts'
import type { ScheduleWeek } from './types.ts'

/** How far an estimated max can realistically climb over the schedule: each week adds its phase's gain. */
export const reachableMax = (estimatedMax: number, schedule: Array<Pick<ScheduleWeek, 'phase'>>): number =>
  estimatedMax * (1 + schedule.reduce((total, { phase }) => total + PHASE_PACE[phase].gainPerWeek, 0))
