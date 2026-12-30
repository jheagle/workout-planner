import type { EquipmentKey, GymEquipment, LoadSteps } from '../gym/types.ts'
import type { WeightUnit } from '../units/types.ts'

type Steps = Omit<LoadSteps, 'unit'>

/**
 * What most gyms have, as a start to change. Dumbbells are one hand's. A Smith machine's and a T-bar's own weight differs
 * too much between gyms, so theirs is the plates only.
 */
const USUAL: Record<WeightUnit, Partial<Record<EquipmentKey, Steps>>> = {
  lbs: {
    barbell: { min: 45, step: 5 },
    ez_bar: { min: 20, step: 10, max: 110 },
    smith_machine: { min: 0, step: 5 },
    t_bar_row: { min: 0, step: 5 },
    dumbbells: { min: 5, step: 5, max: 100 },
    kettlebell: { min: 10, step: 5, max: 70 },
    machine: { min: 10, step: 10 },
    cable_machine: { min: 10, step: 10, max: 200 },
    assisted_machine: { min: 10, step: 10, max: 180, assisted: true }
  },
  kg: {
    barbell: { min: 20, step: 2.5 },
    ez_bar: { min: 10, step: 5, max: 50 },
    smith_machine: { min: 0, step: 2.5 },
    t_bar_row: { min: 0, step: 2.5 },
    dumbbells: { min: 2.5, step: 2.5, max: 45 },
    kettlebell: { min: 4, step: 4, max: 32 },
    machine: { min: 5, step: 5 },
    cable_machine: { min: 5, step: 5, max: 90 },
    assisted_machine: { min: 5, step: 5, max: 80, assisted: true }
  }
}

/** The weights a piece of equipment usually has, in the person's unit. One that takes no weight (a bench) has none. */
export const usualEquipment = (key: EquipmentKey, unit: WeightUnit): GymEquipment => {
  const steps = USUAL[unit][key]
  return steps ? { unit, ...steps } : {}
}
