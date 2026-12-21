import type { LoggingExercise } from '../../../../core/src/logging/types'
import { isRecord } from '../isRecord'

const isOptionalNumber = (value: unknown): boolean => value === undefined || typeof value === 'number'

const isWeight = (value: unknown): boolean =>
  value === null || (isRecord(value) && typeof value.amount === 'number' && (value.unit === 'kg' || value.unit === 'lbs'))

const isLoggedLine = (value: unknown): boolean =>
  isRecord(value) && isOptionalNumber(value.sets) && isOptionalNumber(value.reps) && isOptionalNumber(value.seconds) && isWeight(value.weight)

const isLastSession = (value: unknown): boolean =>
  isRecord(value) && typeof value.date === 'string' && Array.isArray(value.lines) && value.lines.every(isLoggedLine)

/**
 * Whether a value has a logging exercise's shape. Checked once, when the file is loaded, so the form can trust the type.
 * @param value - One item of data/logging.json.
 */
export const isLoggingExercise = (value: unknown): value is LoggingExercise =>
  isRecord(value) &&
  typeof value._id === 'string' &&
  typeof value.name === 'string' &&
  (value.lastSession === undefined || isLastSession(value.lastSession))
