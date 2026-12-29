/** How passkeys are kept from filling the server up. */
export const limits = {
  /** How long a challenge can be answered, in minutes. */
  minutes: 5,
  /** Challenges waiting for an answer, for everyone together. They're in memory. */
  waiting: 10_000,
  /** Challenges one network can ask for in a quarter of an hour. */
  asked: 60,
  /** Passkeys one account can have. */
  perAccount: 20,
  /** One request's body, in bytes. */
  body: 8192
}
