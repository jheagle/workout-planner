import type { ReactNode } from 'react'
import { useEffect, useRef } from 'react'
import { t } from '../text/t'

/** While a plan is being made, with a way to stop it. */
export default function MakingPlan({ onStop }: { onStop: () => void }): ReactNode {
  const heading = useRef<HTMLHeadingElement>(null)
  // The button that led here is gone
  useEffect(() => { heading.current?.focus() }, [])
  return <section className="card grid gap-4">
    <h3 ref={heading} tabIndex={-1} className="text-lg font-semibold outline-none">{t('make.wait.title')}</h3>
    <p>{t('make.wait.about')}</p>
    <div aria-hidden="true" className="h-2 rounded-full bg-main motion-safe:animate-pulse" />
    <button type="button" onClick={onStop}>{t('make.wait.stop')}</button>
  </section>
}
