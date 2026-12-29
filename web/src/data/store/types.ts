import type { Edit, Row } from '../../../../core/src/changes/types'
import type { UUID } from '../../../../core/src/records/types'
import type { SyncServer } from '../sync/types'

/**
 * The user's data on this device: the change log (core/src/changes), encrypted, in IndexedDB. Exercises and muscles
 * everyone shares aren't in it. They come with the app.
 */

/** Encrypted with AES-GCM: unreadable without the key, and an altered one doesn't open. */
export type Sealed = { iv: Uint8Array<ArrayBuffer>, data: ArrayBuffer }

/** One change. Which device's, and which number, can be read without the key. */
export type StoredChange = Sealed & { device: UUID, number: number }

/** Everything up to a point, in place of the changes it covers. Its version goes up each time it's replaced. */
export type StoredSnapshot = Sealed & { version: number }

/** What this device needs to open its data. */
export type StoredDevice = {
  device: UUID,
  /** The number of its last change. A tab that is behind sees that here before it writes. */
  last: number,
  /**
   * Locks the data key. The browser uses it but never gives it out. A shared computer has none here: it's only in the open
   * tabs (../shared/tabKey).
   */
  lock?: CryptoKey,
  /** The key everything is encrypted with, itself encrypted with the lock. */
  dataKey: Sealed,
  /** The account the data key belongs to, once it does (../key). Its other devices have the same one. */
  account?: UUID,
  /** Only when its data is kept in step with other devices (../sync). */
  sync?: SyncPoint
}

/** How far this device and the server know each other's changes. */
export type SyncPoint = {
  /** The number of this device's last change that the server has. */
  sent: number,
  /** The place, in the server's list, of the last change this device has. */
  place: number
}

/** The device's id and its data key, unlocked. */
export type Unlocked = { device: UUID, key: CryptoKey }

/** The user's data as it is now. It's in memory, so there's nothing to wait for. */
export type StoreView = {
  /** The names of the tables that have had records. */
  tables: () => string[],
  /** A table's records. */
  read: (table: string) => Row[],
  /** Whether a record is there, or was and got removed. */
  knows: (table: string, _id: UUID) => boolean
}

/** The user's data, unlocked. */
export type UserStore = StoreView & {
  /**
   * Save one or more edits: all of them, or none. It resolves once they're really stored.
   * @param edits - The edits, or a function that makes them from the data as it is just before saving. Use that when
   *   they depend on it. It may be called again, when another tab saved first.
   * @throws When the browser can't store them (no space left, say).
   */
  save: (edits: readonly Edit[] | ((now: StoreView) => readonly Edit[])) => Promise<void>,
  /**
   * Send this device's new changes and get the other devices'. Saving goes on as usual in the meantime.
   * @param onNews - Called when the data here changed, by another device or tab. Also when the rest fails after it.
   * @throws When the server can't be reached, or sends something that doesn't fit. Nothing is lost: try again later.
   */
  sync: (server: SyncServer, onNews?: () => void) => Promise<void>
}
