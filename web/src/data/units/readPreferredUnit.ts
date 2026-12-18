import { WEIGHT_UNITS } from "../../../../core/src/units/convertWeight"
import { defaultUnit } from "../../../../core/src/units/defaultUnit"
import type { WeightUnit } from "../../../../core/src/units/types"
import { UNIT_KEY } from "./savePreferredUnit"

export const readPreferredUnit = (): WeightUnit => {
    try {
        const stored: string | null = window.localStorage.getItem(UNIT_KEY)
        if (stored && WEIGHT_UNITS.includes(stored)) {
            return stored as WeightUnit
        }
    } catch {
        // Use the system defaults instead
    }
    return defaultUnit(navigator.language)
}
