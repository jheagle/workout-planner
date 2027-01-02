/** Something that broke in the app, with nothing the user typed or logged. */
export type Problem = {
  /** When it last happened, as an ISO time. */
  at: string,
  /** How many times in a row. */
  times: number,
  /** The kind of error, such as TypeError. Never its message: that can quote the user's own data. */
  kind: string,
  /** The screen that was open. */
  screen: string,
  /** Where in the app's code, such as index-Bx3k.js:12:345, the innermost first. The file's name says which build it was. */
  places: string[]
}
