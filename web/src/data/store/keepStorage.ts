let asked = false

/**
 * Ask the browser, once, not to clear this site's data when space runs out. Some browsers ask the user, so call it when
 * there's something to keep. The data is saved whatever the answer is.
 */
export const keepStorage = (): void => {
  if (asked) return
  asked = true
  // Not in every browser
  const { storage } = navigator as { storage?: Partial<StorageManager> }
  storage?.persist?.().catch(() => undefined)
}
