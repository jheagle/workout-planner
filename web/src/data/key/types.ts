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
