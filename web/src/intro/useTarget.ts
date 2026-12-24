import { useEffect, useState } from 'react'

/** Where an element is on the screen, in pixels. */
export type Place = { top: number, left: number, width: number, height: number }

/**
 * Where a part of the app is on the screen, kept up to date when the screen turns.
 * @param name - The part's data-tour name; none looks for nothing.
 * @returns Its place, or undefined when it isn't there.
 */
export const useTarget = (name: string | undefined): Place | undefined => {
  const [found, setFound] = useState<{ name: string, place: Place }>()
  useEffect(() => {
    if (!name) return
    const measure = (): void => {
      const element = document.querySelector(`[data-tour="${name}"]`)
      if (!element) return
      element.scrollIntoView({ block: 'nearest' })
      const { top, left, width, height } = element.getBoundingClientRect()
      setFound({ name, place: { top, left, width, height } })
    }
    const frame = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', measure)
    }
  }, [name])
  return found?.name === name ? found?.place : undefined
}
