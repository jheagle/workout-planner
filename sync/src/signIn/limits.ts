/** How sign-in links are kept from being guessed, or used to flood someone's inbox. */
export const limits = {
  /** How long a link works, in minutes. */
  minutes: 15,
  /** Links one email address can be sent in an hour. */
  perEmail: 5,
  /** Links sent to everyone in an hour: a stop on the cost, far above normal use. */
  inAll: 300,
  /** Links one network can ask for in a quarter of an hour. A gym or a phone company can be one network. */
  asked: 20,
  /** Links one network can try in a quarter of an hour. */
  tried: 60,
  /** One request's body, in bytes. */
  body: 1024
}
