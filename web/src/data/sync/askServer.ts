/** The server answered no. The status says which kind of no: see sync/README.md. */
export class ServerRefusal extends Error {
  readonly status: number

  constructor(status: number, reason: string) {
    super(reason)
    this.status = status
  }
}

/**
 * Ask the sync server something. Who is asking comes from the sign-in's cookie, which only goes to our own site.
 * @returns Its answer, parsed.
 * @throws {ServerRefusal} When it says no. Another error means it wasn't reached.
 */
export const askServer = async (url: string, options: RequestInit = {}): Promise<unknown> => {
  const response = await fetch(url, { ...options, credentials: 'same-origin', cache: 'no-store' })
  const answer = await response.json().catch(() => null) as { error?: unknown } | null
  if (response.ok) return answer
  throw new ServerRefusal(response.status, typeof answer?.error === 'string' ? answer.error : `The sync server answered ${String(response.status)}`)
}

/** Send something as JSON (askServer). */
export const postToServer = (url: string, body: object): Promise<unknown> =>
  askServer(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
