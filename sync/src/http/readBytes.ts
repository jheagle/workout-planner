/** Bytes sent as base64 text, or null when it isn't that. */
export const readBytes = (value: unknown): Buffer | null => {
  if (typeof value !== 'string') return null
  const read = Buffer.from(value, 'base64')
  // Buffer skips what isn't base64, so check it gives the same text back
  return read.toString('base64') === value ? read : null
}
