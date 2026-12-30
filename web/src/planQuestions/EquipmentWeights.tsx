import type { ReactNode } from 'react'
import { useState } from 'react'
import type { LoadSteps } from '../../../core/src/gym/types'
import type { WeightUnit } from '../../../core/src/units/types'
import { readNumber } from '../../../core/src/utilities/readNumber'
import UnitToggle from '../components/UnitToggle'
import NumberField from '../logging/NumberField'
import { t } from '../text/t'

type Fields = { unit: WeightUnit, min: string, step: string, max: string }

/** The weights that were typed, or null when they can't be right. No heaviest means no limit. */
const readFields = ({ unit, min, step, max }: Fields): Pick<LoadSteps, 'unit' | 'min' | 'step' | 'max'> | null => {
  const [lightest, by, heaviest] = [readNumber(min), readNumber(step), readNumber(max)]
  if (lightest === null || !by) return null
  if (max.trim() === '') return { unit, min: lightest, step: by }
  return heaviest !== null && heaviest >= lightest ? { unit, min: lightest, step: by, max: heaviest } : null
}

type EquipmentWeightsProps = {
  load: LoadSteps,
  /** Called on every change, with null while it can't be right. */
  onChange: (load: LoadSteps | null) => void
}

/** The weights a piece of equipment can be set to. */
export default function EquipmentWeights({ load, onChange }: EquipmentWeightsProps): ReactNode {
  const [fields, setFields] = useState<Fields>({ unit: load.unit, min: String(load.min), step: String(load.step), max: load.max === undefined ? '' : String(load.max) })
  const change = (changed: Partial<Fields>): void => {
    const next = { ...fields, ...changed }
    setFields(next)
    const typed = readFields(next)
    onChange(typed && { ...typed, ...(load.assisted ? { assisted: true } : {}) })
  }
  return <div className="grid gap-3 pb-3">
    <UnitToggle legend={t('log.unit')} unit={fields.unit} onChange={unit => { change({ unit }) }} />
    <NumberField label={t('questions.equipment.min')} value={fields.min} step={1} min={0} onChange={min => { change({ min }) }} />
    <NumberField label={t('questions.equipment.step')} value={fields.step} step={0.5} min={0.5} onChange={step => { change({ step }) }} />
    <NumberField label={t('questions.equipment.max')} value={fields.max} step={5} min={0} onChange={max => { change({ max }) }} />
    {!readFields(fields) && <p role="alert" className="font-semibold">{t('questions.equipment.wrong')}</p>}
  </div>
}
