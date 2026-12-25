import { isRecord } from '../isRecord'
import type { SharedData } from './types'

const isListOf = (value: unknown, fields: Record<string, 'string' | 'number'>): boolean =>
  Array.isArray(value) && value.every(item => isRecord(item) && Object.entries(fields).every(([field, type]) => typeof item[field] === type))

/**
 * Whether a value has the shared data's shape. Checked once, when the file is loaded, so the app can trust the type.
 * @param value - Anything, such as parsed JSON.
 */
export const isSharedData = (value: unknown): value is SharedData =>
  isRecord(value) &&
  isListOf(value.exercises, { _id: 'string', name: 'string' }) &&
  isListOf(value.muscles, { _id: 'string', name: 'string' }) &&
  isListOf(value.exerciseMuscle, { exercise_id: 'string', muscle_id: 'string', muscle_rank: 'number' }) &&
  isListOf(value.equipment, { _id: 'string', name: 'string' }) &&
  isListOf(value.exerciseEquipment, { exercise_id: 'string', equipment_id: 'string' }) &&
  isRecord(value.loadKinds) && Object.values(value.loadKinds).every(kind => kind === 'weight' || kind === 'body' || kind === 'assisted')
