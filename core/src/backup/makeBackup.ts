import { BACKUP_VERSION } from './types.ts'
import type { Tables } from './types.ts'

/**
 * All the user's data as a JSON file, not encrypted: it's theirs to read and keep.
 * @param tables - Every table with its records as they are now.
 * @param now - When it's made.
 * @returns The text readBackup reads back.
 */
export const makeBackup = (tables: Tables, now: Date): string =>
  `${JSON.stringify({ workoutPlannerBackup: BACKUP_VERSION, made_at: now.toISOString(), tables }, null, 1)}\n`
