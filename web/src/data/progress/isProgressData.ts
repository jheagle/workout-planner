import type { ProgressData, ProgressPoint } from '../../../../core/src/progress/types'
import { isRecord } from '../isRecord'

const isDates = (value: unknown): boolean => Array.isArray(value) && value.every(date => typeof date === 'string')

const isPoint = (value: unknown): value is ProgressPoint =>
  isRecord(value) && typeof value.date === 'string' && typeof value.amount === 'number'

const isMuscle = (value: unknown): boolean =>
  isRecord(value) && typeof value.name === 'string' && Array.isArray(value.weeks) &&
  value.weeks.every(each => isRecord(each) && typeof each.week === 'string' && typeof each.sets === 'number')

const isSeries = (value: unknown): value is ProgressPoint[] => Array.isArray(value) && value.every(isPoint)

/**
 * Whether a value from outside has the progress data's shape. Checked once, when it's loaded, so the page can trust
 * the type after.
 * @param value - Anything, such as parsed JSON.
 */
export const isProgressData = (value: unknown): value is ProgressData =>
  isRecord(value) &&
  (value.unit === 'kg' || value.unit === 'lbs') &&
  isSeries(value.bodyWeight) &&
  isRecord(value.activeDays) && isDates(value.activeDays.lifting) && isDates(value.activeDays.other) &&
  Array.isArray(value.muscles) && value.muscles.every(isMuscle) &&
  Array.isArray(value.lifts) &&
  value.lifts.every(lift => isRecord(lift) && typeof lift._id === 'string' && typeof lift.name === 'string' && isSeries(lift.points) &&
    (lift.newMachine === undefined || isDates(lift.newMachine)))
