import type { Equipment } from '../records/types.ts'

/** How a name says what it's done with, by the equipment's key. A hang or a chin-up needs the bar; MTS is a make of machine. */
const SAID_BY: Record<string, RegExp> = {
  ab_wheel: /\bab wheel/i,
  assisted_machine: /\bassisted/i,
  back_extension_bench: /\bback extension/i,
  barbell: /\bbarbell/i,
  cable_machine: /\bcable/i,
  captain_s_chair: /\bcaptain/i,
  decline_bench: /\bdecline/i,
  dip_bars: /\bdips?\b/i,
  dumbbells: /\bdumbbell/i,
  exercise_ball: /\bball/i,
  ez_bar: /\bez[- ]?bar/i,
  glute_ham_developer: /\bghd\b/i,
  gymnastic_rings: /\brings?\b/i,
  kettlebell: /\bkettlebell/i,
  machine: /\b(machine|mts)\b/i,
  plyo_box: /\bbox/i,
  pull_up_bar: /\b(pull-?ups?|chin|chin-?ups?|hang|hanging|bars?)\b/i,
  smith_machine: /\bsmith/i,
  suspension_trainer_trx: /\btrx\b/i,
  t_bar_row: /\bt-bar/i
}

/**
 * What an exercise is done with, when its name doesn't say so: "Shoulder Press" is the machine.
 * @param name - The exercise's.
 * @param equipment - All it's done with. An ordinary bench is never given: it doesn't tell one exercise from another.
 */
export const unsaidEquipment = (name: string, equipment: readonly Equipment[]): Equipment[] =>
  equipment.filter(({ key }) => key !== undefined && key !== 'bench' && !SAID_BY[key]?.test(name))
