import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'

/**
 * An element's width, kept up to date, so a chart can be drawn at its real size and its text never scales.
 * @param initial - The width until it's measured, and where it can't be (tests).
 * @returns The ref to put on the element, and its width in pixels.
 */
export const useWidth = <T extends Element>(initial: number): [RefObject<T | null>, number] => {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    if (!ref.current || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => { if (entry?.contentRect.width) setWidth(entry.contentRect.width) })
    observer.observe(ref.current)
    return () => { observer.disconnect() }
  }, [])
  return [ref, width]
}
