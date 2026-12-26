/** What one account may send and keep. Far above normal use: 2.5 years of workouts and weights take about 2 MB. */
export const limits = {
  /** One entry's sealed data, in bytes. */
  entry: 64 * 1024,
  /** Entries in one request, sent or asked for. */
  entries: 500,
  /** One request's body, in bytes. */
  body: 2 * 1024 * 1024,
  /** The sealed data in one answer, in bytes. It stops after the entry that reaches this. */
  page: 1024 * 1024,
  /** Everything an account keeps, in bytes. */
  account: 50 * 1024 * 1024,
  /** Counted for each entry on top of its data, for the row around it. */
  row: 100
}
