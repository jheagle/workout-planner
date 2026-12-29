import { askServer, postToServer } from '../sync/askServer'
import { serverAddress } from './serverAddress'

const session = (): string => `${serverAddress() ?? ''}/session`

/** Who is signed in on this device: their email address, or null. */
export const readAccount = async (): Promise<string | null> =>
  (await askServer(session()) as { email: string | null }).email

/**
 * Email a code and a link to sign in with.
 * @returns The request: the code only works together with it, so only on this device.
 */
export const askForCode = async (email: string): Promise<string> =>
  (await postToServer(`${serverAddress() ?? ''}/sign-in`, { email }) as { request: string }).request

/**
 * Sign this device in, with the token of a link or a request and its typed code.
 * @param isShared - Others use this computer: the server ends it sooner, and the browser when it closes.
 * @returns Who that is.
 */
export const signIn = async (proof: { token: string } | { request: string, code: string }, isShared = false): Promise<string> =>
  (await postToServer(session(), isShared ? { ...proof, isShared } : proof) as { email: string }).email

/** Delete the account and everything the server keeps for it. This signs all its devices out. What's on them stays. */
export const deleteAccount = async (): Promise<void> => { await askServer(`${serverAddress() ?? ''}/account`, { method: 'DELETE' }) }

/** Sign the account's other devices out, for a lost phone. This one stays signed in. */
export const signOutOthers = async (): Promise<void> => { await askServer(`${session()}/others`, { method: 'DELETE' }) }

/** Sign this device out. It goes on when the page is closed or loaded again meanwhile. */
export const signOut = async (): Promise<void> => { await askServer(session(), { method: 'DELETE', keepalive: true }) }
