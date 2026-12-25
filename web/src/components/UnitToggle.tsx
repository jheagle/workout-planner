import type { ReactNode } from 'react'
import { useId } from 'react'
import type { WeightUnit } from '../../../core/src/units/types'
import { t } from '../text/t'

type UnitToggleProps = {
  /** What it's for. */
  legend: string,
  /** Only for screen readers, where the field beside it says enough. */
  isLegendHidden?: boolean,
  unit: WeightUnit,
  onChange: (unit: WeightUnit) => void
}

/** Kilograms or pounds, side by side, with the chosen one filled in. */
export default function UnitToggle({ legend, isLegendHidden = false, unit, onChange }: UnitToggleProps): ReactNode {
  const id = useId()
  return <fieldset>
    <legend className={isLegendHidden ? 'sr-only' : 'field-label'}>{legend}</legend>
    <div className="inline-flex rounded-lg border border-edge bg-card p-0.5">
      {(['kg', 'lbs'] as const).map(each => <label key={each} className="grid min-h-11 min-w-11 cursor-pointer place-items-center rounded-md px-2 text-muted has-checked:bg-tint has-checked:font-semibold has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent">
        <input type="radio" className="sr-only" name={id} value={each} checked={unit === each} onChange={() => { onChange(each) }} />
        <span>{t(`units.${each}`)}<span className="sr-only"> {t(`units.${each}Long`)}</span></span>
      </label>)}
    </div>
  </fieldset>
}
