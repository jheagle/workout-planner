/** The weekday of a day of the plan, 1 (Monday) to 7 (Sunday): dayNumberOf the other way around. */
export const dayOfWeekOf = (dayNumber: number, first: number): number => (dayNumber + first - 2) % 7 + 1
