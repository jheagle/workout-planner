/**
 * Seconds as a clock: 30 is '0:30', 125 is '2:05'.
 * @param {number} seconds
 * @returns {string}
 */
export const formatSeconds = (seconds: number): string => `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`
