import { ServerRefusal } from '../data/sync/askServer'
import { t } from './t'

/** What to say when something went wrong on our server, with the reference that finds it in the log. Undefined for any other error. */
export const serverFailure = (error: unknown): string | undefined => {
  const failure = error instanceof Error && !(error instanceof ServerRefusal) ? error.cause : error
  return failure instanceof ServerRefusal && failure.reference ? t('problem.server', { reference: failure.reference }) : undefined
}
