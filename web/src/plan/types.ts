import type { DateString, NumericString, WeightUnit } from '../utilities/types'

export type DayKind = 'build' | 'lighter' | 'taper' | 'test'

export type weekdayType = 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday'

export type PlannedExercise = {
    name: string,
    sets: number,
    reps: number,
    weight?: NumericString,
    unit?: WeightUnit
}

export type PlannedDay = {
    date: DateString,
    week: number,
    kind: DayKind,
    exercises?: PlannedExercise[]
}
