/** What plans may cost, and how many an account can have made (WP-56 and WP/pricing in tm). Money is in US dollars. */
export const caps = {
  /** For one account in a calendar month (UTC). */
  account: 3,
  /** For everyone together in a calendar month. */
  app: 10,
  /** Plans in this many days: a new one, and one more to change it. */
  plans: 2,
  days: 10
}
