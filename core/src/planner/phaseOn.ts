import type { DateString } from '../dates/types.ts'
import type { Phase, TrainingPhase } from '../gym/types.ts'

/** The phase on a date: maintain when none covers it. */
export const phaseOn = (phases: TrainingPhase[] | undefined, date: DateString): Phase =>
  phases?.find(({ from, to }) => from <= date && (!to || date <= to))?.phase ?? 'maintain'
