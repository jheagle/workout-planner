import { formatErrors } from '../checks/formatErrors.ts'
import type { PlanError } from '../checks/types.ts'
import type { ModelMessage } from './types.ts'

/**
 * The message for a second try: the exact errors, and the whole plan again.
 * @param errors - They quote exercise names, so they have to come from checks on hideNames(context).
 */
export const fixMessage = (errors: PlanError[]): ModelMessage => ({
  role: 'user',
  content: `The checks found these problems:\n${formatErrors(errors)}\n\nReturn the whole plan again with every one fixed, keeping what was fine.`
})
