/**
 * Fill in a field as if the user typed it. Password managers such as LastPass watch for that, and don't offer to save what a
 * script only put there. The focus goes back to where it was.
 * @returns False when the browser can't: then set it the usual way.
 */
export const typeInto = (field: HTMLInputElement, text: string): boolean => {
  const before = document.activeElement
  field.focus({ preventScroll: true })
  field.select()
  // Deprecated, but nothing else gives the events that typing does, and every browser has it. Not in every kind of page, though
  // eslint-disable-next-line @typescript-eslint/no-deprecated, @typescript-eslint/no-unnecessary-condition
  document.execCommand?.('insertText', false, text)
  if (before instanceof HTMLElement) before.focus({ preventScroll: true })
  return field.value === text
}
