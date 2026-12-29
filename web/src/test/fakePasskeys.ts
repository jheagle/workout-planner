import { vi } from 'vitest'

export type FakePasskeys = {
  /** When it gives its secret: always, only once it's used, or never (LastPass). */
  gives: 'always' | 'used' | 'never',
  /** What the browser throws instead of answering. */
  fails: Error | undefined,
  made: PublicKeyCredentialCreationOptions[],
  /** What it gives as its secret, for one that doesn't follow the standard. */
  odd?: unknown
}

const buffer = (text: string): ArrayBuffer => new TextEncoder().encode(text).buffer

/** A browser with one passkey, for the global `navigator`. The secret is the same each time, like a real one's. */
export const fakePasskeys = (secret = new Uint8Array(32).fill(7)): FakePasskeys => {
  const state: FakePasskeys = { gives: 'always', fails: undefined, made: [] }
  const answer = (response: Record<string, ArrayBuffer>, isUsed: boolean) => {
    const hasSecret = state.gives === 'always' || (state.gives === 'used' && isUsed)
    const prf = state.gives === 'never' ? undefined : { enabled: true, ...hasSecret && { results: { first: state.odd ?? secret.slice().buffer } } }
    return { id: 'cGFzc2tleQ', rawId: buffer('passkey'), type: 'public-key', response, getClientExtensionResults: () => ({ prf }) }
  }
  const credentials = {
    create: ({ publicKey }: { publicKey: PublicKeyCredentialCreationOptions }) => {
      if (state.fails) return Promise.reject(state.fails)
      state.made.push(publicKey)
      return Promise.resolve(answer({ clientDataJSON: buffer('made'), attestationObject: buffer('object') }, false))
    },
    get: () => state.fails
      ? Promise.reject(state.fails)
      : Promise.resolve(answer({ clientDataJSON: buffer('used'), authenticatorData: buffer('data'), signature: buffer('signature') }, true))
  }
  vi.stubGlobal('PublicKeyCredential', vi.fn())
  Object.defineProperty(navigator, 'credentials', { configurable: true, value: credentials })
  return state
}
