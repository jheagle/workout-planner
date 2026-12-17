/**
 * A number for people: at most one decimal, none when it's whole (67.5, 30.6, 225).
 * @param {number} amount
 * @returns {string}
 */
export const formatAmount = (amount: number): string => String(Math.round(amount * 10) / 10)
