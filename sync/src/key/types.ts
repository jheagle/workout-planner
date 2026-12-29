/**
 * An account's data key, locked with its recovery key. A new device gets it from here and opens it with the recovery key,
 * which only the user has. The server can't.
 */
export type RecoveryLock = { iv: Buffer, data: Buffer }

/**
 * The same data key, locked with a passphrase that the user made up. Argon2id stretches the passphrase first, with this
 * salt, this much memory (KiB) and this many passes. The passphrase never comes here.
 */
export type PassphraseLock = RecoveryLock & { salt: Buffer, memory: number, passes: number }
