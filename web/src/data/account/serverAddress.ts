/**
 * Where the sync server is, for example `/sync`, or undefined in a build without one: then there are no accounts.
 * It has to be on the app's own site, for its cookie and for the page's security policy.
 */
export const serverAddress = (): string | undefined => (import.meta.env.VITE_SYNC_SERVER as string | undefined) || undefined
