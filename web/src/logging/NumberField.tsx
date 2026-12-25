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
  onChange: (value: string) => void
}

/** A number to type, or to change with big - and + buttons. */
export default function NumberField({ label, value, step, min, onChange }: NumberFieldProps): ReactNode {
  const id = useId()
  const change = (by: number): void => {
    const next = Math.max(min, (Number(value.replace(',', '.')) || 0) + by)
    // Without the rounding, 0.1 + 0.2 shows as 0.30000000000000004
    onChange(String(Math.round(next * 100) / 100))
  }
  return <div>
    <label htmlFor={id}>{label}</label>
    <div className="flex gap-2">
      <button type="button" className="w-14 text-xl" aria-label={t('log.less', { label })} onClick={() => { change(-step) }}>−</button>
      <input
        id={id}
        className="w-full min-w-0 flex-1 text-center text-xl"
        // Not type="number": it changes when scrolled, and refuses a comma. This still brings up the number keys
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={event => { onChange(event.target.value) }}
        onFocus={event => { event.target.select() }}
      />
      <button type="button" className="w-14 text-xl" aria-label={t('log.more', { label })} onClick={() => { change(step) }}>+</button>
    </div>
  </div>
}
