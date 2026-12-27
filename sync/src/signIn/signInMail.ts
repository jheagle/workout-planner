import { limits } from './limits.ts'
import type { Mail } from './types.ts'

/**
 * The email with a sign-in link. It's the same with and without an account.
 * @param to - Who asked.
 * @param app - Where the app is.
 * @param token - What the link proves. After the "#", so a browser never sends it along with a page's address.
 */
export const signInMail = (to: string, app: string, token: string): Mail => ({
  to,
  subject: 'Sign in to Relevo Fit',
  text: `Open this link to sign in to Relevo Fit:

${new URL(`/#sign-in=${token}`, app).href}

It works once, for ${String(limits.minutes)} minutes.

Didn't ask for this? Then you can ignore it, and don't share the link: whoever opens it gets in.
`
})
