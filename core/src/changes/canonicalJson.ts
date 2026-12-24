const sorted = (_key: string, value: unknown): unknown =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value

/**
 * JSON with every object's keys in the same order, so equal values give the same text on every device.
 * @param value - Anything JSON can hold. A field that is undefined is left out, as JSON does.
 */
export const canonicalJson = (value: unknown): string => JSON.stringify(value, sorted)
