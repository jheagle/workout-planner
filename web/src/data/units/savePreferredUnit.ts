import type { WeightUnit } from "../../../../core/src/units/types"

// Weights show in the viewer's unit, remembered in this browser (a convenience: without storage it starts from the
// browser's language each time)
export const UNIT_KEY: string = 'workoutPlanner.unit'

export const savePreferredUnit = (unit: WeightUnit): WeightUnit => {
    try {
        window.localStorage.setItem(UNIT_KEY, unit)
    } catch {
        // Nothing saved, the system defaults will be used.
    }
    return unit
}
