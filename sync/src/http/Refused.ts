/** A request that can't be done, with the status and the reason to answer. Never put data in the reason. */
export class Refused extends Error {
  readonly status: number

  constructor (status: number, reason: string) {
    super(reason)
    this.status = status
  }
}
