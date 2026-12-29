import type { UUID } from '../../../core/src/records/types.ts'
import type { RecoveryLock } from '../key/types.ts'

/** The app's own site. A passkey made for one site doesn't work on another. */
export type Site = {
  /** Its address, like `https://app.example`. */
  origin: string,
  /** Its domain, which passkeys belong to. */
  domain: string
}

/** The account's data key, locked with a secret only this passkey can make. Null for a passkey that can't make one. */
export type PasskeyLock = RecoveryLock | null

/** A passkey as its owner sees it. */
export type Passkey = {
  /** In base64url, as browsers write it. */
  id: string,
  /** Whether it opens the data as well, or only signs in. */
  canUnlock: boolean,
  createdAt: Date,
  lastUsed: Date | null
}

/** Who a passkey turned out to be from, with what it needs to open the data. */
export type PasskeySignIn = { account: UUID, email: string, lock: PasskeyLock }
