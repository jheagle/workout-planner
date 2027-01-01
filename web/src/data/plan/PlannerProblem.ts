/** Why no plan came, when the person can do something about it. */
export type PlannerProblemReason =
  /** They aren't signed in, or not any more. */
  | 'signIn'
  | 'offline'
  /** One is being made already, maybe from another device. */
  | 'busy'
  /** They had their plans for now, or this month's are used up. */
  | 'later'
  /** None of the plans passed the checks. */
  | 'checks'
  /** The server doesn't have it any more: it waited too long, or another device asked for one. */
  | 'gone'

export class PlannerProblem extends Error {
  readonly reason: PlannerProblemReason
  /** With 'later': when the next one can be made. */
  readonly until: Date | undefined

  constructor (reason: PlannerProblemReason, until?: Date, options?: ErrorOptions) {
    super(reason, options)
    this.name = 'PlannerProblem'
    this.reason = reason
    this.until = until
  }
}
