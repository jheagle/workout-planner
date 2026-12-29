/** What every passkey makes its secret from. Part of the format: another text gives other secrets, which open nothing. */
const SECRET_FOR = 'workout-planner v1 passkey'

/** Every real secret is this long, in bytes. */
const LENGTH = 32

/** Ask a passkey for its secret as well (WebAuthn's PRF extension). */
export const askSecret = (): AuthenticationExtensionsClientInputs => ({ prf: { eval: { first: new TextEncoder().encode(SECRET_FOR) } } })

/**
 * The secret a passkey just made: the same each time, and only for this site. It never leaves the device.
 * @returns Null when it can't make one, or not while it's being made.
 */
export const readSecret = (credential: PublicKeyCredential): Uint8Array<ArrayBuffer> | null => {
  const first = credential.getClientExtensionResults().prf?.results?.first
  if (!first) return null
  // Copied: some browsers give a view of something larger, and 1Password gives a plain array of numbers
  const secret = ArrayBuffer.isView(first) ? new Uint8Array(first.buffer, first.byteOffset, first.byteLength).slice() : new Uint8Array(first).slice()
  // Text, for example, would turn into no bytes at all: a lock that anyone can open
  return secret.length === LENGTH ? secret : null
}
