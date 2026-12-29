import type { UUID } from '../../../../core/src/records/types'
import type { Sealed } from '../store/types'

/** Where an account's data key is kept, locked with its recovery key (sync/ in this repo). It can't open it. */
export type KeyServer = {
  /** Which account this device is signed in to, and its locked key, or null when no device has made one. */
  find: () => Promise<{ account: UUID, lock: Sealed | null }>,
  /**
   * Keep the locked key.
   * @throws {ServerRefusal} With status 409 when the account has one already.
   */
  keep: (lock: Sealed) => Promise<void>
}

/**
 * What this device has to do before its data can go to the account:
 * - ready: nothing, it has the account's key.
 * - new: the account has no key yet. Show a new recovery key, and keep it (keepRecoveryKey).
 * - locked: another device made the key. Ask for the recovery key (joinAccount).
 * - other: the data here belongs to another account.
 */
export type KeyState = 'ready' | 'new' | 'locked' | 'other'

/** How a passphrase was made into a secret, with Argon2id: a random salt, the memory in KiB, and the passes over it. */
export type Stretch = { salt: Uint8Array<ArrayBuffer>, memory: number, passes: number }

/** The account's data key, locked with a passphrase. */
export type PassphraseLock = Sealed & Stretch

/** Where that is kept: the same server, which never gets the passphrase. */
export type PassphraseServer = {
  /** Which account this device is signed in to, and its key locked with a passphrase, or null when it has none. */
  find: () => Promise<{ account: UUID, lock: PassphraseLock | null }>,
  /**
   * Keep it, in the place of an earlier one.
   * @throws {ServerRefusal} With status 409 when the account has no recovery key.
   */
  keep: (lock: PassphraseLock) => Promise<void>,
  /** The passphrase doesn't open the data any more. The recovery key does. */
  forget: () => Promise<void>
}
