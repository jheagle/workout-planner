import type { ReactNode } from 'react'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { t } from '../text/t'
import type { MainScreen } from './screens'
import { MAIN_SCREENS } from './screens'

/** A swipe is over when nothing has moved for this long. */
const SETTLED_MS = 120

/**
 * The main screens side by side; the browser does the swiping. All of them stay on the page, so what's typed in one is
 * still there after a look at another.
 * @param props.current - The screen to show.
 * @param props.isCovered - Whether something else is shown over them.
 * @param props.onSwiped - Called with the screen a swipe ended on.
 * @param props.content - What's on each screen.
 */
export default function SwipeScreens({ current, isCovered, onSwiped, content }: {
  current: MainScreen
  isCovered: boolean
  onSwiped: (screen: MainScreen) => void
  content: Record<MainScreen, ReactNode>
}): ReactNode {
  const scroller = useRef<HTMLDivElement>(null)
  const settling = useRef<number>(undefined)
  const index = MAIN_SCREENS.indexOf(current)

  useLayoutEffect(() => {
    const element = scroller.current
    if (!element) return
    const show = (): void => { element.scrollLeft = index * element.clientWidth }
    show()
    if (typeof ResizeObserver === 'undefined') return
    // Turning the phone changes the width, and so where each screen starts
    const observer = new ResizeObserver(show)
    observer.observe(element)
    return () => { observer.disconnect() }
  }, [index])

  useEffect(() => () => { window.clearTimeout(settling.current) }, [])

  const waitForSwipe = (): void => {
    window.clearTimeout(settling.current)
    settling.current = window.setTimeout(() => {
      const element = scroller.current
      if (!element?.clientWidth) return
      const position = element.scrollLeft / element.clientWidth
      const swipedTo = MAIN_SCREENS[Math.round(position)]
      // Between two screens, a finger is still holding it
      if (swipedTo && swipedTo !== current && Math.abs(position - Math.round(position)) < 0.02) onSwiped(swipedTo)
    }, SETTLED_MS)
  }

  return <div
    ref={scroller}
    onScroll={waitForSwipe}
    inert={isCovered}
    className={`col-start-1 row-start-1 flex min-h-0 snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] ${isCovered ? 'invisible' : ''}`}
  >
    {MAIN_SCREENS.map(screen => <section
      key={screen}
      aria-label={t(`screens.${screen}`)}
      inert={screen !== current}
      // relative: keeps text hidden for screen readers inside its own screen, or it makes the whole page scroll
      className="relative w-full shrink-0 snap-start snap-always overflow-y-auto p-4"
    >
      <div className="mx-auto grid max-w-3xl gap-8">{content[screen]}</div>
    </section>)}
  </div>
}
