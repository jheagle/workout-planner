import type { ReactNode } from 'react'
import { useId } from 'react'
import { t } from '../text/t'
import { MOST_LEFT } from './mostLeft'

type RepsLeftProps = {
  /** Reps in reserve; undefined when it isn't said. */
  value: number | undefined,
  /** The question, when it has to say which set it's about. */
  legend?: string,
  onChange: (value: number | undefined) => void
}

/** How many more reps were possible, one tap to answer. It starts at "not sure", so it can be left alone. */
export default function RepsLeft({ value, legend = t('repsLeft.legend'), onChange }: RepsLeftProps): ReactNode {
  const id = useId()
  return <fieldset>
    <legend className="field-label">{legend}</legend>
    <div className="flex rounded-lg border border-edge bg-card p-0.5">
      {[undefined, ...Array.from({ length: MOST_LEFT + 1 }, (_, count) => count)].map(each => <label key={each ?? 'none'} className={`grid min-h-11 cursor-pointer place-items-center rounded-md px-1 text-center whitespace-nowrap text-muted tabular-nums has-checked:bg-tint has-checked:font-semibold has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent ${each === undefined ? 'flex-auto' : 'flex-1'}`}>
        <input type="radio" className="sr-only" name={id} checked={value === each} onChange={() => { onChange(each) }} />
        <span>{each === undefined ? t('repsLeft.notSure') : t(each === MOST_LEFT ? 'repsLeft.orMore' : 'repsLeft.count', { left: each })}</span>
      </label>)}
    </div>
  </fieldset>
}
