import type { StoredChange } from '../store/types'

/** A sealed change with its place in the server's list. */
export type PlacedChange = StoredChange & { place: number }

/** The sync server (sync/ in this repo), signed in to one account. It can't read what it keeps. */
export type SyncServer = {
  /** Store this device's next changes, all or none. Sending one again is fine. */
  send: (changes: readonly StoredChange[]) => Promise<void>,
  /** The changes after a place, from every device, and whether there are more. */
  list: (after: number) => Promise<{ changes: PlacedChange[], more: boolean }>
}
