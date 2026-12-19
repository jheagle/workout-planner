import type { SavedEntry } from './types.ts'

/** The version of the text format: it goes up when an older reader couldn't read the new text. */
export const ENTRIES_VERSION = 1

/**
 * Entries as text, to copy off the phone and import into the database. It is JSON with one entry per line, so it can
 * still be read by eye.
 * @param entries - The entries, in the order they were saved.
 * @returns The text textToEntries reads back.
 */
export const entriesToText = (entries: SavedEntry[]): string =>
  `{"workoutPlanner":${String(ENTRIES_VERSION)},"entries":[\n${entries.map(entry => JSON.stringify(entry)).join(',\n')}\n]}`
