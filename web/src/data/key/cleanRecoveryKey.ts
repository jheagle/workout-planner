/**
 * A recovery key, or a part of one, without what doesn't matter: capitals, spaces and dashes don't, and an O counts as 0
 * and an I or L as 1.
 */
export const cleanRecoveryKey = (text: string): string =>
  text.toUpperCase().replace(/[\s\-\u2010-\u2015]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1')
