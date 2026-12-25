import type { ReactNode } from 'react'
import { useState } from 'react'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { savePreferredUnit } from '../data/units/savePreferredUnit'
import { t } from '../text/t'
import UnitToggle from './UnitToggle'

/** The unit to show weights in, remembered on this device. */
export default function UnitSelector(): ReactNode {
  const [unit, setUnit] = useState(readPreferredUnit)
  return <UnitToggle legend={t('units.legend')} unit={unit} onChange={chosen => {
    savePreferredUnit(chosen)
    setUnit(chosen)
  }} />
}
