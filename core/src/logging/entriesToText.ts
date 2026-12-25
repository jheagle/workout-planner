import type { Exercise } from '../records/types.ts'
import type { SavedEntry } from './types.ts'

/** The version of the text format: it goes up when an older reader couldn't read the new text. */
export const ENTRIES_VERSION = 1

/**
 * Entries as text, to copy off the phone and import into the database. It is JSON with one entry per line, so it can
 * still be read by eye.
 * @param entries - The entries, in the order they were saved.
 * @param ownExercises - The exercises the user added. The ones in the entries go with them: the database may not have them.
 * @returns The text textToEntries reads back.
 */
export const entriesToText = (entries: SavedEntry[], ownExercises: Exercise[] = []): string => {
  const used = new Set(entries.map(entry => entry.exercise_id))
  const exercises = ownExercises.filter(({ _id }) => used.has(_id)).map(({ _id, name, muscles = [] }) => ({ _id, name, ...(muscles.length > 0 ? { muscles } : {}) }))
  return `{"workoutPlanner":${String(ENTRIES_VERSION)},${exercises.length > 0 ? `"exercises":${JSON.stringify(exercises)},` : ''}"entries":[\n${entries.map(entry => JSON.stringify(entry)).join(',\n')}\n]}`
}
