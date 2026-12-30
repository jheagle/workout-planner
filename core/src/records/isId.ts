import type { UUID } from './types.ts'

const PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Whether a value from outside can be a record's _id. */
export const isId = (value: unknown): value is UUID => typeof value === 'string' && PATTERN.test(value)
