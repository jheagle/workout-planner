import { localDate } from '../../../core/src/dates/localDate'
import { PlannerProblem } from '../data/plan/PlannerProblem'
import { formatDay } from '../plan/format/formatDay'
import { serverFailure } from '../text/serverFailure'
import { t } from '../text/t'

/** What to say when no plan came. */
export const planProblem = (error: unknown): string => {
  const failure = serverFailure(error)
  if (failure) return failure
  if (!(error instanceof PlannerProblem)) return t('make.failed')
  const { reason, until } = error
  if (reason === 'later' && until) return t('make.problem.later', { day: formatDay(localDate(until)) })
  return reason === 'later' ? t('make.failed') : t(`make.problem.${reason}`)
}
