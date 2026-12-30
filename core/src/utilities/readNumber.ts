/** A number as someone types it, with a point or a comma. Null when it isn't one, or is below 0. */
export const readNumber = (text: string): number | null => {
  const typed = text.trim().replace(',', '.')
  return /^\d+(\.\d*)?$|^\.\d+$/.test(typed) ? Number(typed) : null
}
