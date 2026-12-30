/**
 * A day of the plan, counting from 1 on its first day, so rest between days is a subtraction.
 * @param weekIndex - counts from 0
 * @param dayOfWeek - 1 (Monday) to 7 (Sunday)
 * @param first - the weekday that the plan's weeks start on (firstWeekday)
 */
export const dayNumberOf = (weekIndex: number, dayOfWeek: number, first: number): number => weekIndex * 7 + (dayOfWeek - first + 7) % 7 + 1
