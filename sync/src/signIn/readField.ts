/** A text field of a request's parsed body, or nothing when it isn't there or isn't text. */
export const readField = (body: unknown, field: string): string | undefined => {
  const value = typeof body === 'object' && body !== null ? (body as Record<string, unknown>)[field] : undefined
  return typeof value === 'string' ? value : undefined
}
