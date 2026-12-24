import type { ReactNode } from 'react'
import type { WeightUnit } from '../../../core/src/units/types'
import { readPreferredUnit } from '../data/units/readPreferredUnit'
import { savePreferredUnit } from '../data/units/savePreferredUnit'

export default function UnitSelector(): ReactNode {
    const preferredUnit: WeightUnit = readPreferredUnit()

    const updatePreferredUnit = (event: React.ChangeEvent<HTMLInputElement>): void => {
        const newUnit: WeightUnit = event.target.value as WeightUnit
        savePreferredUnit(newUnit)
    }
    return <fieldset>
        <legend>Show weights in</legend>
        <span className="me-6 inline-flex min-h-11 items-center">
            <input
                id="unit-kg"
                type="radio"
                name="unit"
                value="kg"
                defaultChecked={preferredUnit === 'kg'}
                onChange={updatePreferredUnit}
            />
            <label htmlFor="unit-kg">kg<span className="sr-only"> (kilograms)</span></label>
        </span>
        <span className="me-6 inline-flex min-h-11 items-center">
            <input
                id="unit-lbs"
                type="radio"
                name="unit"
                value="lbs"
                defaultChecked={preferredUnit === 'lbs'}
                onChange={updatePreferredUnit}
            />
            <label htmlFor="unit-lbs">lbs<span className="sr-only"> (pounds)</span></label>
        </span>
    </fieldset>
}
