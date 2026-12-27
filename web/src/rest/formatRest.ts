/**
 * Seconds as minutes and seconds: 95 is 1:35.
 * @param seconds - Whole seconds, 0 or more.
 */
export const formatRest = (seconds: number): string =>
  `${String(Math.floor(seconds / 60))}:${String(seconds % 60).padStart(2, '0')}`
