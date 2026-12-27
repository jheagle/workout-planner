import { lifetimes } from './lifetimes.ts'

/**
 * The Set-Cookie header that gives a device its session, or takes it away.
 *
 * `__Host-`: browsers only take it over HTTPS and from this exact host, so another site under the same domain can't set
 * it. HttpOnly: the page's scripts can't read it. Strict: it's never sent with a request another site starts.
 * @param token - The session's token, or null to remove the cookie.
 */
export const sessionCookie = (token: string | null): string =>
  `__Host-session=${token ?? ''}; Path=/; Max-Age=${String(token ? lifetimes.most * 24 * 60 * 60 : 0)}; Secure; HttpOnly; SameSite=Strict`
