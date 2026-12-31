import type { ReactNode } from 'react'
import { t } from '../text/t'

/** Says that a plan is made up, wherever its workouts show. */
export default function ExampleTag(): ReactNode {
  return <p><span className="rounded-full bg-tint px-2 py-0.5 text-sm font-semibold text-accent">{t('made.example')}</span></p>
}
