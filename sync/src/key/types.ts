/**
 * An account's data key, locked with its recovery key. A new device gets it from here and opens it with the recovery key,
 * which only the user has. The server can't.
 */
export type RecoveryLock = { iv: Buffer, data: Buffer }
