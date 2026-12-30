import type { ReactNode } from 'react'
import type { WeightUnit } from '../../../core/src/units/types'
import UnitToggle from '../components/UnitToggle'
import NumberField from '../logging/NumberField'
import { t } from '../text/t'
import type { SetFields } from './readSet'

const WEIGHT_STEP: Record<WeightUnit, number> = { kg: 2.5, lbs: 5 }

/** A weight, its unit and the reps. */
export default function SetField({ legend, fields, onChange }: { legend: string, fields: SetFields, onChange: (fields: SetFields) => void }): ReactNode {
  return <fieldset className="grid gap-4">
    <legend className="mb-2 font-semibold">{legend}</legend>
    <NumberField label={t('questions.weight', { unit: t(`units.${fields.unit}`) })} value={fields.weight} step={WEIGHT_STEP[fields.unit]} min={0} onChange={weight => { onChange({ ...fields, weight }) }}>
      <UnitToggle legend={t('log.unit')} isLegendHidden unit={fields.unit} onChange={unit => { onChange({ ...fields, unit }) }} />
    </NumberField>
    <NumberField label={t('log.reps')} value={fields.reps} step={1} min={1} onChange={reps => { onChange({ ...fields, reps }) }} />
  </fieldset>
}
