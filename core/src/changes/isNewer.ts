import type { Version } from './types.ts'

/**
 * Whether one version of a record wins over another: the latest edit does. Two edits at the same time go by device id,
 * which means nothing but is the same everywhere, so every device ends up with the same data.
 */
export const isNewer = (one: Pick<Version, 'time' | 'device'>, other: Pick<Version, 'time' | 'device'>): boolean =>
  one.time === other.time ? one.device > other.device : one.time > other.time
