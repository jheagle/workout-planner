/** A request that can't be done, with the status and the reason to answer. Never put data in the reason. */
export class Refused extends Error {
  readonly status: number
  /** When it can be done, if that's known. */
  readonly until: Date | null

  constructor (status: number, reason: string, until: Date | null = null) {
    super(reason)
    this.status = status
    this.until = until
  }
}
