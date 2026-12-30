import type { PlanError } from './types.ts'

/** Errors as the list a model gets for its second try: one line each, the field first. */
export const formatErrors = (errors: PlanError[]): string => errors.map(({ path, message }) => `- ${path || 'plan'}: ${message}`).join('\n')
