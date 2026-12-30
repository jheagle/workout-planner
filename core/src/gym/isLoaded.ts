import type { GymEquipment, LoadSteps } from './types.ts'

/** Whether equipment takes a weight (a barbell, a machine) or not (a bench). */
export const isLoaded = (equipment: GymEquipment | null | undefined): equipment is LoadSteps => Boolean(equipment?.step)
