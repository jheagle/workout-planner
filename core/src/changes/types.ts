import type { UUID } from '../records/types.ts'

/**
 * The user's data is kept as a log of small changes, never edited or reordered (WP/security-design, D4). Each device
 * writes its own chain: every change holds the hash of the one before it, so a missing, moved or altered change shows.
 * Each change gets encrypted before it's stored or sent. These are the plain values.
 */

/** The format's version. A change written by a newer app is refused, never guessed at. */
export const FORMAT = 1

/** One record as stored: any JSON object with its _id. */
export type Row = { _id: UUID }

/** What to change: a whole record as it should be now, or the _id of one to remove. */
export type Edit =
  | { table: string, put: Row }
  | { table: string, remove: UUID }

/** One entry of the log. */
export type Change = Edit & {
  format: typeof FORMAT,
  device: UUID,
  /** Counts 1, 2, 3 on its device. */
  number: number,
  /** The hash of the device's change before this one; null on its first. */
  previous: string | null,
  /**
   * Orders edits of the same record: milliseconds since 1970, but always later than every change the device had seen.
   * So an edit wins over the version it was made from, even when the device's clock is behind.
   */
  time: number
}

/** The last change of a device's chain. */
export type Head = { number: number, hash: string }

/** The newest version of a record. A removed one is remembered, so an older edit that arrives late can't bring it back. */
export type Version = { time: number, device: UUID, row: Row | null }

/** Everything the log says so far. Never changed in place. */
export type LogState = {
  heads: ReadonlyMap<UUID, Head>,
  /** The latest time of any change. */
  time: number,
  /** By table, then by _id. */
  tables: ReadonlyMap<string, ReadonlyMap<UUID, Version>>
}

/** A LogState as JSON. Once it's stored, the changes it covers aren't needed any more. */
export type Snapshot = {
  format: typeof FORMAT,
  time: number,
  heads: Array<Head & { device: UUID }>,
  tables: Array<{ table: string, versions: Array<Version & { _id: UUID }> }>
}
