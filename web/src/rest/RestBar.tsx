import type { ReactNode } from 'react'
import { useSyncExternalStore } from 'react'
import { t } from '../text/t'
import { formatRest } from './formatRest'
import type { Rest } from './useRest'

const MORE_SECONDS = 30
/** It goes away by itself this long after the end: the workout is over, or was forgotten. */
const GONE_AFTER = -10 * 60

const watchClock = (onChange: () => void): (() => void) => {
  const timer = window.setInterval(onChange, 250)
  // A phone holds timers back while the app is hidden
  document.addEventListener('visibilitychange', onChange)
  return () => {
    window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onChange)
  }
}
const noClock = (): (() => void) => () => {}

/** The rest that's running, on every screen: the time left and what's next. */
export default function RestBar({ rest: { end, next, add, stop } }: { rest: Rest }): ReactNode {
  const left = useSyncExternalStore(end === undefined ? noClock : watchClock, () => end === undefined ? GONE_AFTER : Math.ceil((end - Date.now()) / 1000))
  const isShown = left > GONE_AFTER
  const isOver = left <= 0

  return <section aria-label={t('rest.label')} hidden={!isShown} className="border-t border-rule bg-card">
    <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2">
      <div className="min-w-0 flex-1">
        {isShown && !isOver && <p role="timer" className="text-2xl/7 font-semibold tabular-nums">{formatRest(left)}</p>}
        {/* Always there, or a screen reader wouldn't hear it come in */}
        <p role="status" className="font-semibold">{isShown && isOver && t('rest.over')}</p>
        {isShown && next && <p className="line-clamp-2 text-sm">{t('rest.next', { name: next })}</p>}
      </div>
      {isShown && <span className="flex shrink-0 gap-1">
        <button type="button" className="button-tint" aria-label={t('rest.moreLabel', { count: MORE_SECONDS })} onClick={() => { add(MORE_SECONDS) }}>{t('rest.more', { count: MORE_SECONDS })}</button>
        <button type="button" className="button-quiet" onClick={stop}>{t(isOver ? 'rest.close' : 'rest.skip')}</button>
      </span>}
    </div>
  </section>
}
