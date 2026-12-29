import { lifetimes } from './lifetimes.ts'

/**
 * The Set-Cookie header that gives a device its session, or takes it away.
 *
 * `__Host-`: browsers only take it over HTTPS and from this exact host, so another site under the same domain can't set
 * it. HttpOnly: the page's scripts can't read it. Strict: it's never sent with a request another site starts.
 * @param token - The session's token, or null to remove the cookie.
 * @param isShared - On a shared computer: without an age, browsers drop it when they close.
 */
export const sessionCookie = (token: string | null, isShared = false): string => {
  const age = token && isShared ? '' : ` Max-Age=${String(token ? lifetimes.most * 24 * 60 * 60 : 0)};`
  return `__Host-session=${token ?? ''}; Path=/;${age} Secure; HttpOnly; SameSite=Strict`
}
