const listeners = new Set<() => void>()

/**
 * Hear about each save on this page, once it's stored.
 * @returns Call it to stop.
 */
export const watchSaves = (listener: () => void): (() => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

/** Something was saved (userStore). */
export const tellSaved = (): void => { listeners.forEach(listener => { listener() }) }
