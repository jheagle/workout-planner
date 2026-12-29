/** The fewest characters. Someone with a copy of the locked key can keep guessing, so a short one isn't safe (WP-42). */
export const SHORTEST = 15

/**
 * What stretching costs a new passphrase: 64 MiB and 3 passes, as RFC 9106 advises where memory is short. Each lock says its
 * own, so this can go up later without locking anyone out.
 */
export const COST = { memory: 65_536, passes: 3 }

/** The most to do for a lock that comes from the server: more could freeze a phone. The server has the same limits. */
export const MOST = { memory: 262_144, passes: 10 }
