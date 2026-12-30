/** Whether a number is whole and from min to max. */
export const isWholeIn = (value: number, min: number, max: number): boolean => Number.isInteger(value) && value >= min && value <= max
