import { useCallback, useState } from 'react'
import type { RefCallback } from 'react'

/**
 * An element's width, kept up to date, so a chart can be drawn at its real size and its text never scales. The element
 * may come later than the component: a chart has none until it has something to show.
 * @param initial - The width until it's measured, and where it can't be (tests).
 * @returns The ref to put on the element, and its width in pixels.
 */
export const useWidth = <T extends Element>(initial: number): [RefCallback<T>, number] => {
  const [width, setWidth] = useState(initial)
  const ref = useCallback((element: T) => {
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => { if (entry?.contentRect.width) setWidth(entry.contentRect.width) })
    observer.observe(element)
    return () => { observer.disconnect() }
  }, [])
  return [ref, width]
}
