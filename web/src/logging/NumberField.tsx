import type { ReactNode } from 'react'
import { useId } from 'react'
import { t } from '../text/t'

type NumberFieldProps = {
  label: string,
  value: string,
  /** How much the buttons change it by. */
  step: number,
  /** The buttons stop here. */
  min: number,
  onChange: (value: string) => void,
  /** Something to pick beside the number, such as its unit. */
  children?: ReactNode
}

/** A number to type, or to change with big - and + buttons. */
export default function NumberField({ label, value, step, min, onChange, children }: NumberFieldProps): ReactNode {
  const id = useId()
  const change = (by: number): void => {
    const next = Math.max(min, (Number(value.replace(',', '.')) || 0) + by)
    // Without the rounding, 0.1 + 0.2 shows as 0.30000000000000004
    onChange(String(Math.round(next * 100) / 100))
  }
  return <div>
    <label htmlFor={id} className="field-label">{label}</label>
    <div className="flex gap-2">
      <div className="flex min-w-0 flex-1 rounded-lg border border-edge bg-card focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent">
        <button type="button" className="button-quiet w-11 shrink-0 px-0 text-2xl" aria-label={t('log.less', { label })} onClick={() => { change(-step) }}>−</button>
        <input
          id={id}
          className="min-h-12 w-full min-w-0 flex-1 border-0 px-0 text-center text-xl font-semibold tabular-nums focus-visible:outline-none"
          // Not type="number": it changes when scrolled, and refuses a comma. This still brings up the number keys
          inputMode="decimal"
          autoComplete="off"
          value={value}
          onChange={event => { onChange(event.target.value) }}
          onFocus={event => { event.target.select() }}
        />
        <button type="button" className="button-quiet w-11 shrink-0 px-0 text-2xl" aria-label={t('log.more', { label })} onClick={() => { change(step) }}>+</button>
      </div>
      {children}
    </div>
  </div>
}
