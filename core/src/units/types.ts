import type { NumericString } from "../utilities/types"

export type WeightUnit = 'kg' | 'lbs'

export type Weight = {
  amount: number,
  unit: WeightUnit
} | null

export type WorkoutWeight = {
    weight?: NumericString | number | null,
    unit?: WeightUnit | undefined,
    weight_effort?: string | undefined
}
