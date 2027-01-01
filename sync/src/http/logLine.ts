/** The paths there are. Any other is logged as "other": what someone typed there could be anything. */
const PATHS = new Set([
  '/sign-in', '/session', '/session/others', '/entries', '/key', '/key/passphrase', '/passkeys', '/passkeys/challenge', '/plans', '/plans/errors', '/account'
])

type Answered = {
  method: string | undefined,
  /** As it was asked, with what comes after the "?". */
  url: string | undefined,
  status: number,
  /** How long it took, in milliseconds. */
  took: number,
  reference: string,
  /** Why it failed, when that wasn't the request's fault: a code, never what was sent. */
  failure?: string | undefined
}

/** What the log keeps of one request. Never who it's from: no address, account, cookie, or anything after the "?". */
export const logLine = ({ method, url, status, took, reference, failure }: Answered): string => {
  const path = (url ?? '').split('?')[0] ?? ''
  return [method, PATHS.has(path) ? path : 'other', String(status), `${String(Math.round(took))}ms`, reference, ...failure ? [failure] : []].join(' ')
}
