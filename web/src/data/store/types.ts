import type { Edit, Row } from '../../../../core/src/changes/types'
import type { UUID } from '../../../../core/src/records/types'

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
  /** Locks the data key. The browser uses it but never gives it out. A passkey can take its place (WP-52). */
  lock: CryptoKey,
  /** The key everything is encrypted with, itself encrypted with the lock. */
  dataKey: Sealed
}

/** The device's id and its data key, unlocked. */
export type Unlocked = { device: UUID, key: CryptoKey }

/** The user's data, unlocked. */
export type UserStore = {
  /** A table's records as they are now. They're in memory, so there's nothing to wait for. */
  read: (table: string) => Row[],
  /**
   * Save one or more edits: all of them, or none. It resolves once they're really stored.
   * @throws When the browser can't store them (no space left, say).
   */
  save: (edits: readonly Edit[]) => Promise<void>
}
