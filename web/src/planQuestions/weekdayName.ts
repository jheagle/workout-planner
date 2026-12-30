import { LOCALE } from '../text/locale'

/** A weekday in the app's language: 1 is Monday, 7 is Sunday. */
export const weekdayName = (day: number, weekday: 'long' | 'short'): string =>
  // 5 January 2026 was a Monday
  new Intl.DateTimeFormat(LOCALE, { weekday }).format(new Date(2026, 0, 4 + day))
