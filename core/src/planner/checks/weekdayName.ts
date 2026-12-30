const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** The name of a day of the week, 1 (Monday) to 7 (Sunday). In English and never translated: a model reads it too. */
export const weekdayName = (dayOfWeek: number): string => WEEKDAYS[dayOfWeek - 1] ?? `day ${String(dayOfWeek)}`
