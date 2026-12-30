/** The week a day is in, counting from 0. Day 1 is the plan's first Monday. */
export const weekIndexOf = (dayNumber: number): number => Math.ceil(dayNumber / 7) - 1
