import type { PlanError } from '../../../core/src/planner/checks/types.ts'
import { fields } from './fields.ts'
import { limits } from './limits.ts'

const errors = fields.list(fields.shape({
  // weeks[1].days[0].exercises[2].weight, or empty for the plan as a whole
  path: fields.text(/^[\w.[\]]{0,80}$/),
  message: fields.line(limits.message)
}), limits.errors)

/**
 * What the checks on the phone found wrong with a plan. The server can't check the words, only that each is one short line, so
 * the plan's schema and the caps on cost are what limits their use.
 * @param value - The body's errors.
 * @throws {Refused} When it's anything else.
 */
export const readPlanErrors = (value: unknown): PlanError[] => errors(value, 'errors')
