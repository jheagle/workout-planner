import type { UUID } from '../../../core/src/records/types.ts'

/** One change as a device sealed it (web/src/data/store/types.ts). The server can't open it. */
export type Entry = { device: UUID, number: number, iv: Buffer, data: Buffer }

/** An entry with its place in the account's list. */
export type PlacedEntry = Entry & { place: number }
