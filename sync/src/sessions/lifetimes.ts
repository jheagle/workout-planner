/** How long a sign-in lasts, in days, or in hours for one on a shared computer. clear_old_sign_ins in schema.sql has them too. */
export const lifetimes = {
  /** Without being used. */
  unused: 30,
  /** In all, however often it's used. Also how long the browser keeps the cookie. */
  most: 180,
  /**
   * On a shared computer, in hours, however often it's used. The browser is asked to forget it when it closes, but some keep
   * it to open the same pages again.
   */
  shared: 12
}
