import { parseDate } from '../dates/parseDate.ts'
import type { DateString } from '../dates/types.ts'
import { isWholeIn } from '../planner/checks/isWholeIn.ts'
import { LIMITS } from '../planner/checks/limits.ts'
import { isId } from '../records/isId.ts'
import { isRecord } from '../utilities/isRecord.ts'
import { MAX_SESSION_MINUTES } from './types.ts'
import type { PlanAnswers } from './types.ts'

const LOAD_FIELDS = ['unit', 'min', 'step', 'max', 'addOns', 'assisted']

const isWhole = (value: unknown, min: number, max: number): boolean => typeof value === 'number' && isWholeIn(value, min, max)
const isNumberFrom = (value: unknown, min: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= min
const isAbove0 = (value: unknown): value is number => isNumberFrom(value, 0) && value > 0
const isUnit = (value: unknown): boolean => value === 'kg' || value === 'lbs'
const isWeight = (value: unknown): boolean => isRecord(value) && isAbove0(value.amount) && isUnit(value.unit)

const isLift = (value: unknown): value is Record<string, unknown> =>
  isRecord(value) && isId(value.exerciseId) && isWeight(value.weight) && isWhole(value.reps, 1, LIMITS.maxGoalReps)

const isGoal = (value: unknown): boolean => isLift(value) && isWhole(value.weeks, LIMITS.minWeeks, LIMITS.maxWeeks)

const isStatedLift = (value: unknown): boolean =>
  isLift(value) && typeof value.date === 'string' && parseDate(value.date as DateString) !== null

const isDays = (value: unknown): boolean =>
  Array.isArray(value) && value.length > 0 && value.every(day => isWhole(day, 1, 7)) && new Set(value).size === value.length

const isEquipment = (value: unknown): boolean => {
  if (!isRecord(value)) return false
  // A bench has no weights. With only some of the fields it's a damaged one, not a bench
  if (LOAD_FIELDS.every(field => value[field] === undefined)) return true
  const { unit, min, step, max, addOns, assisted } = value
  return isUnit(unit) && isNumberFrom(min, 0) && isAbove0(step) &&
    (max === undefined || isNumberFrom(max, min)) &&
    (addOns === undefined || (Array.isArray(addOns) && addOns.every(isAbove0))) &&
    (assisted === undefined || typeof assisted === 'boolean')
}

const CHECKS: Record<keyof PlanAnswers, (value: unknown) => boolean> = {
  goal: isGoal,
  liftNow: isStatedLift,
  trainingDays: isDays,
  sessionMinutes: value => isWhole(value, 1, MAX_SESSION_MINUTES),
  equipment: value => isRecord(value) && Object.values(value).every(isEquipment),
  avoid: value => Array.isArray(value) && value.every(isId),
  bodyweight: isWeight
}

/**
 * Whether what was stored, or is in a backup, can be used as answers: each one that's there is sound. A goal that's out of
 * reach is still an answer; checkGoal says so.
 */
export const isPlanAnswers = (value: unknown): value is PlanAnswers =>
  isRecord(value) && Object.entries(CHECKS).every(([field, isSound]) => value[field] === undefined || isSound(value[field]))
