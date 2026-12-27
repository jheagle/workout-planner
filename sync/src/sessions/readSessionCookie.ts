/**
 * The session's token from a request's Cookie header, or null when there's none that looks like one.
 * @param header - The header.
 */
export const readSessionCookie = (header: string | undefined): string | null =>
  /(?:^|;\s*)__Host-session=([\w-]{43})(?:;|$)/.exec(header ?? '')?.[1] ?? null
