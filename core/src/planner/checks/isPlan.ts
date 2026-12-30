import type { ProposedPlan } from './types.ts'

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

const isListOf = (value: unknown, is: (item: unknown) => boolean): boolean => Array.isArray(value) && value.every(is)

const isWeight = (value: unknown): boolean => isRecord(value) && typeof value.amount === 'number' && (value.unit === 'kg' || value.unit === 'lbs')

const isExercise = (value: unknown): boolean => isRecord(value) &&
  typeof value.exerciseId === 'string' &&
  (value.equipmentId === null || typeof value.equipmentId === 'string') &&
  typeof value.sets === 'number' &&
  typeof value.reps === 'number' &&
  (value.weight === null || isWeight(value.weight))

const isDay = (value: unknown): boolean => isRecord(value) && typeof value.dayOfWeek === 'number' && isListOf(value.exercises, isExercise)

const isWeek = (value: unknown): boolean => isRecord(value) && typeof value.week === 'number' && isListOf(value.days, isDay)

/**
 * Whether something has the shape of a plan (planSchema), so the rules can trust their types. A model's reply is checked
 * with it where it comes in. Whether it's a good plan is up to the rules.
 */
export const isPlan = (value: unknown): value is ProposedPlan => isRecord(value) && typeof value.summary === 'string' && isListOf(value.weeks, isWeek)
