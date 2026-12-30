import type { GymEquipment } from './types.ts'

/** Whether the equipment's weight helps instead of loads (an assisted pull-up machine): less weight is harder. */
export const isAssisted = (equipment: GymEquipment | null | undefined): boolean => Boolean(equipment?.assisted)
