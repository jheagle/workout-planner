import type { UUID } from '../../../../core/src/records/types'
import type { Sealed } from '../store/types'

/** One of the account's passkeys, as the server lists it. */
export type Passkey = {
  id: string,
  /** Whether it opens the workouts as well, or only signs in. */
  canUnlock: boolean,
  createdAt: Date,
  lastUsed: Date | null
}

/** What a passkey answered, in the form the server checks. Never with the secret it made. */
export type PasskeyAnswer = {
  id: string,
  rawId: string,
  type: string,
  response: Record<string, string>,
  clientExtensionResults: Record<string, never>
}

/** The sync server's part that keeps passkeys (sync/README.md). */
export type PasskeyServer = {
  /** Something new for a passkey to sign. */
  challenge: () => Promise<Uint8Array<ArrayBuffer>>,
  list: () => Promise<Passkey[]>,
  add: (passkey: PasskeyAnswer, lock: Sealed | null) => Promise<void>,
  remove: (id: string) => Promise<void>,
  /** Sign this device in. The lock is the data key locked with this passkey, or null when it only signs in. */
  signIn: (passkey: PasskeyAnswer, isShared?: boolean) => Promise<{ email: string, account: UUID, lock: Sealed | null }>
}
