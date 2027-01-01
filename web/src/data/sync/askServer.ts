/** The server answered no. The status says which kind of no: see sync/README.md. */
export class ServerRefusal extends Error {
  readonly status: number
  /** When to ask again, if the server said so. */
  readonly until: Date | undefined
  /** What finds it in the server's log, when something went wrong there: 7F3-K2Q. */
  readonly reference: string | undefined

  constructor(status: number, reason: string, { until, reference }: { until?: Date | undefined, reference?: string | undefined } = {}) {
    super(reason)
    this.status = status
    this.until = until
    this.reference = reference
  }
}

/**
 * Ask the sync server something. Who is asking comes from the sign-in's cookie, which only goes to our own site.
 * @returns Its answer, parsed.
 * @throws {ServerRefusal} When it says no. Another error means it wasn't reached.
 */
export const askServer = async (url: string, options: RequestInit = {}): Promise<unknown> => {
  const response = await fetch(url, { ...options, credentials: 'same-origin', cache: 'no-store' })
  const answer = await response.json().catch(() => null) as { error?: unknown, until?: unknown, reference?: unknown } | null
  if (response.ok) return answer
  throw new ServerRefusal(
    response.status, typeof answer?.error === 'string' ? answer.error : `The sync server answered ${String(response.status)}`,
    {
      until: typeof answer?.until === 'string' ? new Date(answer.until) : undefined,
      // Only what looks like one: it's shown as it is
      reference: typeof answer?.reference === 'string' && /^[\w-]{1,12}$/.test(answer.reference) ? answer.reference : undefined
    })
}

/** Send something as JSON (askServer). */
export const postToServer = (url: string, body: object): Promise<unknown> =>
  askServer(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
