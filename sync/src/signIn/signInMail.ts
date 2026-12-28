import { showCode } from './code.ts'
import { limits } from './limits.ts'
import { signInHtml } from './signInHtml.ts'
import type { Mail } from './types.ts'

/**
 * The email with a sign-in link and code. The code is for the app on an iPhone's home screen: a link opens in Safari,
 * which doesn't share its sign-in with that. It's the same with and without an account.
 * @param to - Who asked.
 * @param app - Where the app is.
 * @param token - What the link proves. After the "#", so a browser never sends it along with a page's address.
 * @param code - The code that goes with it.
 */
export const signInMail = (to: string, app: string, token: string, code: string): Mail => {
  const link = new URL(`/#sign-in=${token}`, app).href
  return {
    to,
    subject: 'Sign in to Relevo Fit',
    html: signInHtml(link, showCode(code)),
    text: `To sign in to Relevo Fit, type this code where you asked for it:

${showCode(code)}

Or open this link, if you use it in a browser:

${link}

They work once, for ${String(limits.minutes)} minutes.

Didn't ask for this? Then you can ignore it, and don't share the code or the link with anyone: they let someone in.
`
  }
}
