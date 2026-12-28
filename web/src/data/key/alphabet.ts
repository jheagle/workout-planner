/** Crockford's base32: no I, L, O or U, so a key that's written down is hard to misread. Five bits a character. */
export const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

/** The secret in a recovery key, in bytes. */
export const SECRET_BYTES = 32
/** The start of the secret's SHA-256, added to the key so that a typo is noticed. */
export const CHECK_BYTES = 2
